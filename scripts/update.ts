/**
 * Rebuilds the lookup tables in src/data from the Unicode Character Database.
 *
 *     node scripts/update.ts [unicode-version]
 *
 * Without an argument the tables are rebuilt for the Unicode version they
 * already use. Set UNICODE_BASE_URL to read the data files from a mirror.
 */
import { readFile, writeFile } from 'node:fs/promises';

import type { Table } from '../src/ranges.ts';

const BASE_URL = process.env.UNICODE_BASE_URL ?? 'https://www.unicode.org/Public';
const LAST = 0x10ffff;
const IDNA_DATA = new URL('../src/data/idna.ts', import.meta.url);
const UTS46_DATA = new URL('../src/data/uts46.ts', import.meta.url);
const UTS46_TESTS = new URL('../test/fixtures/IdnaTestV2.txt', import.meta.url);

// Value names of each generated table. Their order fixes the letter codes
// used in the data files, so only ever append to these lists.
const CLASSES = ['PVALID', 'CONTEXTJ', 'CONTEXTO', 'DISALLOWED', 'UNASSIGNED'];
const BIDI_CLASSES = [
    '', 'L', 'R', 'AL', 'EN', 'ES', 'ET', 'AN', 'CS', 'NSM', 'BN', 'B', 'S', 'WS', 'ON',
    'LRE', 'LRO', 'RLE', 'RLO', 'PDF', 'LRI', 'RLI', 'FSI', 'PDI',
];
const JOINING_TYPES = ['', 'C', 'D', 'L', 'R', 'T'];
const SCRIPTS = ['', 'Greek', 'Han', 'Hebrew', 'Hiragana', 'Katakana'];
const COMBINING = ['', 'mark', 'virama'];
const STATUSES = ['valid', 'mapped', 'deviation', 'ignored', 'disallowed'];

/** RFC 5892 section 2.6 (Exceptions), as inclusive ranges. */
const EXCEPTIONS: Record<string, number[][]> = {
    PVALID: [[0x00df], [0x03c2], [0x06fd, 0x06fe], [0x0f0b], [0x3007]],
    CONTEXTO: [[0x00b7], [0x0375], [0x05f3, 0x05f4], [0x30fb], [0x0660, 0x0669], [0x06f0, 0x06f9]],
    DISALLOWED: [[0x0640], [0x07fa], [0x302e, 0x302f], [0x3031, 0x3035], [0x303b]],
};

/**
 * RFC 5892 section 2.9 (IgnorableBlocks): Combining Diacritical Marks for
 * Symbols, Musical Symbols and Ancient Greek Musical Notation.
 */
const IGNORABLE_BLOCKS = [[0x20d0, 0x20ff], [0x1d100, 0x1d1ff], [0x1d200, 0x1d24f]];

/** RFC 5892 section 2.1 (LetterDigits). */
const LETTER_DIGITS = ['Ll', 'Lu', 'Lo', 'Nd', 'Lm', 'Mn', 'Mc'];

/** A property value per code point; unlisted code points stay `undefined`. */
type Property = (string | undefined)[];

async function download(version: string, path: string): Promise<string> {
    const url = `${BASE_URL}/${version}/${path}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });

    if (!response.ok) {
        throw new Error(`${url}: HTTP ${response.status}`);
    }

    return response.text();
}

/** Turns a list of hexadecimal code points ("0073 0073") into text. */
function text(hex: string): string {
    return String.fromCodePoint(...hex.split(' ').filter(Boolean).map((cp) => parseInt(cp, 16)));
}

/**
 * Reads a UCD file of `range ; field ; ... # comment` lines. `pick` chooses
 * the value to store from the fields of a line, or skips it with `undefined`.
 */
function property(file: string, pick: (fields: string[]) => string | undefined): Property {
    const values: Property = new Array(LAST + 1);

    for (const line of file.split('\n')) {
        const [range, ...fields] = line.split('#')[0].split(';').map((field) => field.trim());
        const value = range ? pick(fields) : undefined;

        if (value === undefined) {
            continue;
        }

        const [first, last = first] = range.split('..').map((cp) => parseInt(cp, 16));

        values.fill(value, first, last + 1);
    }

    return values;
}

/** Reads a binary property such as `White_Space` from a UCD file. */
function flag(file: string, name: string): Property {
    return property(file, ([value]) => (value === name ? name : undefined));
}

/** Reads general category, combining class and bidi class from UnicodeData.txt. */
function unicodeData(file: string): { category: Property; combining: Property; bidi: Property } {
    const category: Property = new Array(LAST + 1);
    const combining: Property = new Array(LAST + 1);
    const bidi: Property = new Array(LAST + 1);
    let first = 0;

    for (const line of file.split('\n')) {
        const [hex, name, gc, ccc, bc] = line.split(';');

        if (!name) {
            continue;
        }

        const last = parseInt(hex, 16);

        // Large blocks are given as a "<..., First>" and "<..., Last>" pair.
        if (name.endsWith(', First>')) {
            first = last;
            continue;
        }

        if (!name.endsWith(', Last>')) {
            first = last;
        }

        category.fill(gc, first, last + 1);
        combining.fill(ccc, first, last + 1);
        bidi.fill(bc, first, last + 1);
    }

    return { category, combining, bidi };
}

/** Run-length encodes `valueAt` over the whole code space. */
function ranges(valueAt: (cp: number) => string): Table {
    const starts: number[] = [];
    const values: string[] = [];

    for (let cp = 0; cp <= LAST; cp++) {
        const value = valueAt(cp);

        if (cp === 0 || value !== values[values.length - 1]) {
            starts.push(cp);
            values.push(value);
        }
    }

    return { starts, values };
}

/** Joins source fragments into indented lines of at most 100 columns. */
function wrap(items: string[], separator: string, indent: string): string {
    const lines: string[] = [];
    let line = '';

    for (const item of items) {
        if (line && indent.length + line.length + item.length + separator.length > 100) {
            lines.push(line);
            line = '';
        }

        line += item + separator;
    }

    return [...lines, line].map((content) => indent + content.trimEnd()).join('\n');
}

/** Writes `value` as an ASCII-only string literal. */
function quote(value: string): string {
    const escaped = Array.from(value, (char) => {
        const cp = char.codePointAt(0)!;

        if (char === "'" || char === '\\') {
            return '\\' + char;
        }

        if (cp >= 0x20 && cp < 0x7f) {
            return char;
        }

        return cp > 0xffff ? `\\u{${cp.toString(16)}}` : '\\u' + cp.toString(16).padStart(4, '0');
    });

    return `'${escaped.join('')}'`;
}

function startsSource(starts: readonly number[]): string {
    const deltas = starts.map((start, index) => String(start - (index ? starts[index - 1] : 0)));

    return `/*#__PURE__*/ unpack([\n${wrap(deltas, ',', '        ')}\n    ])`;
}

/** Source of a table whose values come from the fixed list `names`. */
function tableSource(name: string, doc: string, table: Table, names: string[]): string {
    const codes = table.values.map((value) => {
        const index = names.indexOf(value);

        if (index < 0) {
            throw new Error(`${name}: unexpected value "${value}"`);
        }

        return String.fromCharCode(97 + index);
    });
    const chunks = codes.join('').match(/.{1,96}/g)!.map((chunk) => `        '${chunk}'`);

    return [
        `/** ${doc} */`,
        `export const ${name} = {`,
        `    starts: ${startsSource(table.starts)},`,
        '    values: /*#__PURE__*/ expand(',
        chunks.join(' +\n') + ',',
        `        [${names.map(quote).join(', ')}],`,
        '    ),',
        '};',
        '',
    ].join('\n');
}

const header = '// Generated by scripts/update.ts from the Unicode Character Database. Do not edit.\n';
const current = /unicodeVersion = '([^']+)'/.exec(await readFile(IDNA_DATA, 'utf8').catch(() => ''))?.[1];
const version = process.argv[2] ?? current;

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
    console.error('Usage: node scripts/update.ts <unicode-version>, for example 18.0.0');
    process.exit(1);
}

const [
    unicodeDataFile, propList, coreProperties, hangulFile, scriptsFile, joiningFile, normalizationFile,
    mappingFile, testFile,
] = await Promise.all([
    'ucd/UnicodeData.txt',
    'ucd/PropList.txt',
    'ucd/DerivedCoreProperties.txt',
    'ucd/HangulSyllableType.txt',
    'ucd/Scripts.txt',
    'ucd/extracted/DerivedJoiningType.txt',
    'ucd/DerivedNormalizationProps.txt',
    'idna/IdnaMappingTable.txt',
    'idna/IdnaTestV2.txt',
].map((path) => download(version, path)));

const { category, combining, bidi } = unicodeData(unicodeDataFile);
const whiteSpace = flag(propList, 'White_Space');
const noncharacter = flag(propList, 'Noncharacter_Code_Point');
const joinControl = flag(propList, 'Join_Control');
const defaultIgnorable = flag(coreProperties, 'Default_Ignorable_Code_Point');
const hangul = property(hangulFile, ([type]) => type);
const script = property(scriptsFile, ([name]) => (SCRIPTS.includes(name) ? name : undefined));
const joining = property(joiningFile, ([type]) => type);
const caseFolded = property(normalizationFile, ([name, mapped]) => (name === 'NFKC_CF' ? text(mapped) : undefined));
const status = property(mappingFile, ([name]) => name);
const replacement = property(mappingFile, ([name, mapped]) => (name === 'mapped' ? text(mapped) : undefined));

const exceptions = new Map<number, string>();

for (const [name, list] of Object.entries(EXCEPTIONS)) {
    for (const [first, last = first] of list) {
        for (let cp = first; cp <= last; cp++) {
            exceptions.set(cp, name);
        }
    }
}

/** Derived property value of a code point, following the algorithm in RFC 5892 section 3. */
function idnaClass(cp: number): string {
    const exception = exceptions.get(cp);

    if (exception) {
        return exception;
    }

    if (category[cp] === undefined && !noncharacter[cp]) {
        return 'UNASSIGNED';
    }

    // LDH: hyphen, digits and lowercase ASCII letters.
    if (cp === 0x2d || (cp >= 0x30 && cp <= 0x39) || (cp >= 0x61 && cp <= 0x7a)) {
        return 'PVALID';
    }

    if (joinControl[cp]) {
        return 'CONTEXTJ';
    }

    const unstable = caseFolded[cp] !== undefined && caseFolded[cp] !== String.fromCodePoint(cp);
    const ignorable = defaultIgnorable[cp] || whiteSpace[cp] || noncharacter[cp]
        || IGNORABLE_BLOCKS.some(([first, last]) => cp >= first && cp <= last);
    const oldHangulJamo = ['L', 'V', 'T'].includes(hangul[cp]!);

    if (unstable || ignorable || oldHangulJamo) {
        return 'DISALLOWED';
    }

    return LETTER_DIGITS.includes(category[cp]!) ? 'PVALID' : 'DISALLOWED';
}

const mapped: { starts: number[]; values: string[] } = { starts: [], values: [] };

for (let cp = 0; cp <= LAST; cp++) {
    const value = replacement[cp];

    // A range only has to start where the replacement changes: lookups are
    // made for mapped code points only, never for the gaps between them.
    if (value !== undefined && value !== mapped.values[mapped.values.length - 1]) {
        mapped.starts.push(cp);
        mapped.values.push(value);
    }
}

await writeFile(IDNA_DATA, [
    header + "import { expand, unpack } from '../ranges.ts';\n",
    '/** Unicode version the tables in this directory were generated from. */',
    `export const unicodeVersion = '${version}';\n`,
    tableSource(
        'classes',
        'IDNA2008 derived property value of each code point (RFC 5892).',
        ranges(idnaClass),
        CLASSES,
    ),
    tableSource(
        'bidiClasses',
        'Bidi_Class of each code point; empty for unassigned code points.',
        ranges((cp) => bidi[cp] ?? ''),
        BIDI_CLASSES,
    ),
    tableSource(
        'joiningTypes',
        'Joining_Type of each code point; empty for non-joining ones.',
        ranges((cp) => joining[cp] ?? ''),
        JOINING_TYPES,
    ),
    tableSource(
        'scripts',
        'Script of each code point, for the scripts the CONTEXTO rules refer to.',
        ranges((cp) => script[cp] ?? ''),
        SCRIPTS,
    ),
    tableSource(
        'combining',
        'Marks (General_Category M) and, among them, viramas (Canonical_Combining_Class 9).',
        ranges((cp) => (combining[cp] === '9' ? 'virama' : category[cp]?.startsWith('M') ? 'mark' : '')),
        COMBINING,
    ),
].join('\n'));

await writeFile(UTS46_DATA, [
    header + "import { expand, unpack } from '../ranges.ts';\n",
    tableSource(
        'statuses',
        'UTS #46 status of each code point (IdnaMappingTable.txt).',
        ranges((cp) => status[cp] ?? 'disallowed'),
        STATUSES,
    ),
    '/** Replacements of `mapped` code points. Only look up code points with that status. */',
    'export const replacements = {',
    `    starts: ${startsSource(mapped.starts)},`,
    `    values: [\n${wrap(mapped.values.map(quote), ', ', '        ')}\n    ],`,
    '};',
    '',
].join('\n'));

await writeFile(UTS46_TESTS, testFile);

console.log(`Generated tables for Unicode ${version}.`);

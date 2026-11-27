import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { decode, encode, getCodepointClass, IDNAError } from '../src/index.ts';

/**
 * Domains the conformance test expects a Bidi error for, which this library
 * accepts: like Python's idna, it applies the Bidi Rule to each label that
 * has right-to-left characters, not to the other labels of the same domain.
 */
const BIDI_ACROSS_LABELS = ['0\u00e0.\u05d0', '\u00e0\u02c7.\u05d0', '0a.\u05d0', 'c.0\u00fc.\u05d0', '\u06b6\u06df.7\ua806', '1.\uac7e6.\u{10c41}\u06d0'];

const file = readFileSync(new URL('fixtures/IdnaTestV2.txt', import.meta.url), 'utf8');

function unescape(field: string): string {
    return field
        .replace(/\\x\{([0-9A-Fa-f]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/\\u([0-9A-Fa-f]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/** UTS #46 allows characters that IDNA 2008 does not (they are marked NV8 or XV8 in its mapping table). */
function validInIdna2008(domain: string): boolean {
    return Array.from(domain).every((char) => {
        const type = getCodepointClass(char.codePointAt(0)!);

        return char === '.' || (type !== 'DISALLOWED' && type !== 'UNASSIGNED');
    });
}

/** The runtime normalizes; it cannot do so correctly for characters newer than its Unicode version. */
function knownToRuntime(text: string): boolean {
    return !Array.from(text).some((char) => /\p{Cn}/u.test(char) && getCodepointClass(char.codePointAt(0)!) !== 'UNASSIGNED'
        && !/\p{Noncharacter_Code_Point}/u.test(char));
}

/** A trailing dot (an empty root label) is the only thing wrong with this ASCII form. */
function onlyRootLabelIsEmpty(ascii: string): boolean {
    const labels = ascii.split('.');

    return labels.pop() === '' && labels.every((label) => label.length >= 1 && label.length <= 63) && ascii.length <= 254;
}

it('passes the UTS #46 conformance test (IdnaTestV2.txt)', (t) => {
    let vectors = 0;
    let skipped = 0;

    file.split('\n').forEach((line, index) => {
        const fields = line.split('#')[0].split(';').map((field) => unescape(field.trim()));

        if (fields.length < 7) {
            return;
        }

        // A blank field repeats the one before it; "" stands for the empty string.
        const source = fields[0] === '""' ? '' : fields[0];
        const unicode = fields[1] === '""' ? '' : fields[1] || source;
        const unicodeStatus = fields[2] || '[]';
        const ascii = fields[3] === '""' ? '' : fields[3] || unicode;
        const asciiStatus = fields[4] || unicodeStatus;
        const options = { uts46: true, strict: true };
        const where = `line ${index + 1}: ${JSON.stringify(source)}`;

        if (!knownToRuntime(source + unicode)) {
            skipped++;

            return;
        }

        vectors++;

        const check = (convert: typeof encode, status: string, expected: string) => {
            // Unlike UTS #46, this library does not mind a trailing dot when encoding.
            const fine = status === '[]' || (convert === encode && status === '[A4_2]' && onlyRootLabelIsEmpty(ascii));
            const accepted = /^\[B\d(, B\d)*\]$/.test(status) && BIDI_ACROSS_LABELS.includes(unicode);

            if (fine && validInIdna2008(unicode)) {
                assert.equal(convert(source, options), expected, where);
            } else if (!accepted) {
                assert.throws(() => convert(source, options), IDNAError, where);
            }
        };

        check(decode, unicodeStatus, unicode);
        check(encode, asciiStatus, ascii);
    });

    assert.ok(vectors > 6000);
    t.diagnostic(`${vectors} vectors checked, ${skipped} skipped for characters this runtime (Unicode ${process.versions.unicode}) does not know`);
});

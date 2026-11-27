/**
 * IDNA 2008 (RFC 5890-5893) conversion and validation, with the optional
 * UTS #46 compatibility mapping. The behaviour follows Python's `idna`
 * package, of which this is a port.
 *
 * Positions are counted in code points, not UTF-16 code units.
 */
import { bidiClasses, classes, combining, joiningTypes, scripts } from './data/idna.ts';
import { replacements, statuses } from './data/uts46.ts';
import { IDNABidiError, IDNAError, InvalidCodepoint, InvalidCodepointContext } from './errors.ts';
import type { IDNAErrorCode } from './errors.ts';
import * as punycode from './punycode.ts';
import { lookup } from './ranges.ts';

/** Options of {@link encode}. */
export interface EncodeOptions {
    /** Only accept `.` (U+002E) as label separator, not its ideographic and fullwidth variants. */
    strict?: boolean;
    /** Apply the UTS #46 mapping (case folding, width folding, ...) before converting. */
    uts46?: boolean;
    /** With `uts46`: reject ASCII other than letters, digits and hyphens during the mapping. */
    std3Rules?: boolean;
}

/** Options of {@link decode}. */
export interface DecodeOptions extends EncodeOptions {
    /** Keep `xn--` labels that fail validation as they are (lowercased) instead of throwing. */
    display?: boolean;
}

/** IDNA2008 derived property value of a code point (RFC 5892). */
export type CodepointClass = 'PVALID' | 'CONTEXTJ' | 'CONTEXTO' | 'DISALLOWED' | 'UNASSIGNED';

const MAX_INPUT_LENGTH = 1024; // defensive cap, far above any legitimate name
const MAX_DOMAIN_LENGTH = 253; // RFC 1035, not counting a trailing dot
const MAX_LABEL_LENGTH = 63;
const ACE_PREFIX = 'xn--';
const DOTS = /[.\u3002\uff0e\uff61]/;
const NON_ASCII = /[^\0-\x7f]/;
/** ASCII other than lowercase letters, digits, hyphen and dot (UTS #46 UseSTD3ASCIIRules). */
const STD3_DISALLOWED = /[\0-\x2c\x2f\x3a-\x60\x7b-\x7f]/;

const RTL = new Set(['R', 'AL', 'AN']);
const RTL_ALLOWED = new Set(['R', 'AL', 'AN', 'EN', 'ES', 'CS', 'ET', 'ON', 'BN', 'NSM']);
const RTL_ENDING = new Set(['R', 'AL', 'EN', 'AN']);
const LTR_ALLOWED = new Set(['L', 'EN', 'ES', 'CS', 'ET', 'ON', 'BN', 'NSM']);
const LTR_ENDING = new Set(['L', 'EN']);

function codePoints(text: string): number[] {
    return Array.from(text, (char) => char.codePointAt(0)!);
}

/** Whether `text` is longer than `limit` code points. */
function exceeds(text: string, limit: number): boolean {
    return text.length > limit && (text.length > 2 * limit || codePoints(text).length > limit);
}

/** Rejects non-strings and input beyond the defensive length cap. */
function guard(text: string, kind: 'Label' | 'Domain'): void {
    if (typeof text !== 'string') {
        throw new TypeError(`${kind} must be a string`);
    }

    if (exceeds(text, MAX_INPUT_LENGTH)) {
        throw new IDNAError(`${kind} too long`, 'input_too_long');
    }
}

function hex(cp: number): string {
    return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}

/** Whether a label fits the 63 character limit of DNS labels (RFC 1035). */
export function validLabelLength(label: string): boolean {
    return !exceeds(label, MAX_LABEL_LENGTH);
}

/** Whether a domain fits the DNS limit of 253 characters, or 254 when it includes a trailing dot. */
export function validStringLength(domain: string, trailingDot: boolean): boolean {
    return !exceeds(domain, MAX_DOMAIN_LENGTH + Number(trailingDot));
}

/**
 * Checks a label against the Bidi Rule of RFC 5893.
 *
 * Labels without right-to-left characters pass unless `checkLtr` is set.
 *
 * @throws IDNABidiError when one of the six conditions of the rule is violated.
 */
export function checkBidi(label: string, checkLtr = false): boolean {
    guard(label, 'Label');

    const cps = codePoints(label);
    const fail = (code: IDNAErrorCode, message: string, index: number) =>
        new IDNABidiError(message, code, { text: label, codepoint: cps[index], position: index + 1 });
    const directions = cps.map((cp, index) => {
        const direction = lookup(bidiClasses, cp);

        if (!direction) {
            const message = `Unknown directionality in label ${JSON.stringify(label)} at position ${index + 1}`;

            throw fail('bidi_unknown_direction', message, index);
        }

        return direction;
    });

    if (!checkLtr && !directions.some((direction) => RTL.has(direction))) {
        return true;
    }

    // Rule 1: the first character decides the direction of the label.
    const rtl = directions[0] === 'R' || directions[0] === 'AL';

    if (!rtl && directions[0] !== 'L') {
        const message = `First codepoint in label ${JSON.stringify(label)} must be directionality L, R or AL`;

        throw fail('bidi_rule_1', message, 0);
    }

    let numberType: string | undefined;
    let ending = 0;

    directions.forEach((direction, index) => {
        // Rules 2 and 5: the classes allowed in a label of this direction.
        if (!(rtl ? RTL_ALLOWED : LTR_ALLOWED).has(direction)) {
            const side = rtl ? 'right-to-left' : 'left-to-right';
            const message = `Invalid direction for codepoint at position ${index + 1} in a ${side} label`;

            throw fail(rtl ? 'bidi_rule_2' : 'bidi_rule_5', message, index);
        }

        // Rules 3 and 6 look at the last character that is not a nonspacing mark.
        if (direction !== 'NSM') {
            ending = index;
        }

        // Rule 4: European and Arabic numbers do not mix in a right-to-left label.
        if (rtl && (direction === 'EN' || direction === 'AN')) {
            if (numberType && numberType !== direction) {
                throw fail('bidi_rule_4', 'Can not mix numeral types in a right-to-left label', index);
            }

            numberType = direction;
        }
    });

    if (!(rtl ? RTL_ENDING : LTR_ENDING).has(directions[ending])) {
        throw fail(rtl ? 'bidi_rule_3' : 'bidi_rule_6', 'Label ends with illegal codepoint directionality', ending);
    }

    return true;
}

/**
 * Checks that a label does not start with a combining mark (RFC 5891 section 4.2.3.2).
 *
 * @throws IDNAError when it does.
 */
export function checkInitialCombiner(label: string): boolean {
    const first = label.codePointAt(0);

    if (first !== undefined && lookup(combining, first)) {
        throw new IDNAError('Label begins with an illegal combining character', 'leading_combiner', {
            text: label,
            codepoint: first,
            position: 1,
        });
    }

    return true;
}

/**
 * Checks the hyphen restrictions of RFC 5891 section 4.2.3.1: no hyphen at
 * either end, and none in both the third and fourth position.
 *
 * @throws IDNAError when a restriction is violated.
 */
export function checkHyphenOk(label: string): boolean {
    const [, , third, fourth] = label;

    if (third === '-' && fourth === '-') {
        throw new IDNAError('Label has disallowed hyphens in 3rd and 4th position', 'hyphen_3_4');
    }

    if (label.startsWith('-') || label.endsWith('-')) {
        throw new IDNAError('Label must not start or end with a hyphen', 'hyphen_start_end');
    }

    return true;
}

/**
 * Checks that a label is in Unicode Normalization Form C.
 *
 * @throws IDNAError when it is not.
 */
export function checkNfc(label: string): void {
    guard(label, 'Label');

    if (label.normalize('NFC') !== label) {
        throw new IDNAError('Label must be in Normalization Form C', 'not_nfc');
    }
}

/**
 * Whether the joiner at code point index `pos` of `label` is allowed there
 * (CONTEXTJ rules, RFC 5892 appendix A.1 and A.2).
 */
export function validContextJ(label: string, pos: number): boolean {
    guard(label, 'Label');

    const cps = codePoints(label);
    const joiningType = (index: number) => lookup(joiningTypes, cps[index] ?? -1);
    const afterVirama = lookup(combining, cps[pos - 1] ?? -1) === 'virama';

    // ZERO WIDTH JOINER: after a virama
    if (cps[pos] === 0x200d) {
        return afterVirama;
    }

    if (cps[pos] !== 0x200c) {
        return false;
    }

    // ZERO WIDTH NON-JOINER: after a virama, or between two characters that
    // join towards it, ignoring transparent ones in between.
    let before = pos - 1;
    let after = pos + 1;

    while (joiningType(before) === 'T') {
        before--;
    }

    while (joiningType(after) === 'T') {
        after++;
    }

    return afterVirama || (['L', 'D'].includes(joiningType(before)!) && ['R', 'D'].includes(joiningType(after)!));
}

/**
 * Whether the code point at code point index `pos` of `label` is allowed
 * there (CONTEXTO rules, RFC 5892 appendix A.3 to A.9).
 */
export function validContextO(label: string, pos: number): boolean {
    guard(label, 'Label');

    const cps = codePoints(label);
    const cp = cps[pos];
    const script = (index: number) => lookup(scripts, cps[index] ?? -1);
    const within = (value: number, first: number, last: number) => value >= first && value <= last;

    // MIDDLE DOT: between two "l"
    if (cp === 0x00b7) {
        return cps[pos - 1] === 0x6c && cps[pos + 1] === 0x6c;
    }

    // GREEK LOWER NUMERAL SIGN (KERAIA): before a Greek character
    if (cp === 0x0375) {
        return script(pos + 1) === 'Greek';
    }

    // HEBREW PUNCTUATION GERESH and GERSHAYIM: after a Hebrew character
    if (cp === 0x05f3 || cp === 0x05f4) {
        return script(pos - 1) === 'Hebrew';
    }

    // KATAKANA MIDDLE DOT: in a label with Hiragana, Katakana or Han
    if (cp === 0x30fb) {
        return cps.some((other) => ['Hiragana', 'Katakana', 'Han'].includes(lookup(scripts, other)!));
    }

    // ARABIC-INDIC DIGITS and EXTENDED ARABIC-INDIC DIGITS do not mix
    if (within(cp, 0x0660, 0x0669)) {
        return !cps.some((other) => within(other, 0x06f0, 0x06f9));
    }

    if (within(cp, 0x06f0, 0x06f9)) {
        return !cps.some((other) => within(other, 0x0660, 0x0669));
    }

    return false;
}

/**
 * Runs all IDNA 2008 validity checks on a single label: NFC, hyphens,
 * leading combining mark, the class of each code point with its contextual
 * rules, and the Bidi Rule.
 *
 * @throws IDNAError (or a subclass naming the kind of problem) when the label is not valid.
 */
export function checkLabel(label: string): void {
    guard(label, 'Label');

    if (label === '') {
        throw new IDNAError('Empty label', 'empty_label');
    }

    // Bounds the work done below. The looser domain limit is used on purpose,
    // to stay compatible with some UTS #46 uses.
    if (!validStringLength(label, true)) {
        throw new IDNAError('Label too long', 'label_too_long');
    }

    checkNfc(label);
    checkHyphenOk(label);
    checkInitialCombiner(label);

    codePoints(label).forEach((cp, pos) => {
        const type = lookup(classes, cp);
        const details = { text: label, codepoint: cp, position: pos + 1 };
        const where = `position ${pos + 1}`;
        const quoted = JSON.stringify(label);

        if (type === 'CONTEXTJ' && !validContextJ(label, pos)) {
            const message = `Joiner ${hex(cp)} not allowed at ${where} in ${quoted}`;

            throw new InvalidCodepointContext(message, 'contextj', details);
        }

        if (type === 'CONTEXTO' && !validContextO(label, pos)) {
            const message = `Codepoint ${hex(cp)} not allowed at ${where} in ${quoted}`;

            throw new InvalidCodepointContext(message, 'contexto', details);
        }

        if (type === 'DISALLOWED' || type === 'UNASSIGNED') {
            const message = `Codepoint ${hex(cp)} at ${where} of ${quoted} not allowed`;

            throw new InvalidCodepoint(message, 'disallowed_codepoint', details);
        }
    });

    checkBidi(label);
}

/**
 * Converts a single label to its A-label (the ASCII form starting with
 * `xn--`). Valid ASCII labels are returned as they are.
 *
 * @throws IDNAError when the label is not valid or its A-label exceeds 63 characters.
 */
export function alabel(label: string): string {
    guard(label, 'Label');

    let result = label;

    if (NON_ASCII.test(label)) {
        checkLabel(label);
        result = ACE_PREFIX + punycode.encode(codePoints(label));
    } else {
        ulabel(label);
    }

    if (!validLabelLength(result)) {
        throw new IDNAError('Label too long', 'label_too_long');
    }

    return result;
}

/**
 * Converts a single label to its U-label (the Unicode form). ASCII labels
 * are lowercased; labels that are already Unicode are only validated.
 *
 * @throws IDNAError when the label is malformed or not valid.
 */
export function ulabel(label: string): string {
    guard(label, 'Label');

    if (NON_ASCII.test(label)) {
        checkLabel(label);

        return label;
    }

    const lower = label.toLowerCase();

    if (!lower.startsWith(ACE_PREFIX)) {
        checkLabel(lower);

        return lower;
    }

    const encoded = lower.slice(ACE_PREFIX.length);

    if (!encoded) {
        throw new IDNAError('Malformed A-label, no Punycode eligible content found', 'invalid_alabel');
    }

    if (encoded.endsWith('-')) {
        throw new IDNAError('A-label must not end with a hyphen', 'invalid_alabel');
    }

    const cps = punycode.decode(encoded);

    if (!cps) {
        throw new IDNAError('Invalid A-label', 'invalid_alabel');
    }

    // RFC 5891 section 5.3: an A-label must be the encoding its U-label
    // produces. Otherwise different names on the wire would display the same.
    if (punycode.encode(cps) !== encoded) {
        throw new IDNAError('A-label is not the canonical Punycode encoding of its U-label', 'non_canonical_alabel');
    }

    const decoded = String.fromCodePoint(...cps);

    checkLabel(decoded);

    return decoded;
}

/**
 * Applies the UTS #46 mapping to a domain: characters are kept, replaced,
 * dropped or rejected according to their status, and the result is
 * normalized to NFC. Deviation characters such as `ß` are kept, as
 * transitional processing is deprecated.
 *
 * @param std3Rules Reject ASCII characters other than lowercase letters,
 * digits, hyphens and dots in the result (UseSTD3ASCIIRules).
 * @throws InvalidCodepoint when the domain contains a character that is not allowed.
 */
export function uts46Remap(domain: string, std3Rules = true): string {
    guard(domain, 'Domain');

    const cps = codePoints(domain);
    const fail = (code: IDNAErrorCode, pos: number) => {
        const message = `Codepoint ${hex(cps[pos])} not allowed at position ${pos + 1} in ${JSON.stringify(domain)}`;

        return new InvalidCodepoint(message, code, { text: domain, codepoint: cps[pos], position: pos + 1 });
    };
    let output = '';
    let start = 0;

    /** Copies the unchanged characters from `start` up to `end`, then skips the one at `end`. */
    const flush = (end: number) => {
        for (let pos = start; std3Rules && pos < end; pos++) {
            if (STD3_DISALLOWED.test(String.fromCodePoint(cps[pos]))) {
                throw fail('uts46_std3', pos);
            }
        }

        output += String.fromCodePoint(...cps.slice(start, end));
        start = end + 1;
    };

    cps.forEach((cp, pos) => {
        const status = lookup(statuses, cp);

        if (status === 'valid' || status === 'deviation') {
            return;
        }

        if (status === 'disallowed') {
            throw fail('uts46_disallowed', pos);
        }

        flush(pos);

        if (status === 'mapped') {
            const replacement = lookup(replacements, cp)!;

            if (std3Rules && STD3_DISALLOWED.test(replacement)) {
                throw fail('uts46_std3', pos);
            }

            output += replacement;
        }
    });

    flush(cps.length);

    return output.normalize('NFC');
}

/** Maps (when asked to) and splits a domain into labels; also tells whether it ended with a dot. */
function split(domain: string, options: EncodeOptions): [labels: string[], trailingDot: boolean] {
    guard(domain, 'Domain');

    if (options.uts46) {
        domain = uts46Remap(domain, options.std3Rules ?? false);
    }

    if (!validStringLength(domain, true)) {
        throw new IDNAError('Domain too long', 'domain_too_long');
    }

    if (domain === '') {
        throw new IDNAError('Empty domain', 'empty_domain');
    }

    const labels = domain.split(options.strict ? '.' : DOTS);
    const trailingDot = labels[labels.length - 1] === '';

    return [trailingDot ? labels.slice(0, -1) : labels, trailingDot];
}

/**
 * Converts a domain name to its ASCII form, label by label.
 *
 * @example
 * encode('ドメイン.テスト'); // 'xn--eckwd4c7c.xn--zckzah'
 * encode('Königsgäßchen', { uts46: true }); // 'xn--knigsgchen-b4a3dun'
 *
 * @throws IDNAError when the domain is empty, too long or contains a label that is not valid.
 */
export function encode(domain: string, options: EncodeOptions = {}): string {
    const [labels, trailingDot] = split(domain, options);
    const result = labels.map((label) => alabel(label)).join('.') + (trailingDot ? '.' : '');

    if (!validStringLength(result, trailingDot)) {
        throw new IDNAError('Domain too long', 'domain_too_long');
    }

    return result;
}

/**
 * Converts a domain name to its Unicode form, label by label.
 *
 * @example
 * decode('xn--eckwd4c7c.xn--zckzah'); // 'ドメイン.テスト'
 *
 * @throws IDNAError when the domain is empty, too long or contains a label that is not valid.
 */
export function decode(domain: string, options: DecodeOptions = {}): string {
    const [labels, trailingDot] = split(domain, options);
    const result = labels.map((label) => {
        try {
            return ulabel(label);
        } catch (error) {
            const encoded = label.slice(0, ACE_PREFIX.length).toLowerCase() === ACE_PREFIX;

            if (options.display && encoded && error instanceof IDNAError) {
                return label.toLowerCase();
            }

            throw error;
        }
    });

    return result.join('.') + (trailingDot ? '.' : '');
}

/** {@link encode} under the name RFC 3490 gave the operation. */
export function toASCII(domain: string): string {
    return encode(domain);
}

/** {@link decode} under the name RFC 3490 gave the operation. */
export function toUnicode(domain: string): string {
    return decode(domain);
}

/**
 * IDNA2008 derived property value of a code point (RFC 5892), computed for
 * the bundled Unicode version.
 *
 * @throws RangeError when `cp` is not a code point.
 */
export function getCodepointClass(cp: number): CodepointClass {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10ffff) {
        throw new RangeError(`Invalid code point ${cp}`);
    }

    return lookup(classes, cp)!;
}

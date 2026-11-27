/** Punycode (RFC 3492), working on arrays of code points. */

const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 0x80;
const MAX_INT = 0x7fffffff;
const DIGITS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Bias adaptation (RFC 3492 section 6.1). */
function adapt(delta: number, count: number, first: boolean): number {
    let k = 0;

    delta = first ? Math.floor(delta / DAMP) : delta >> 1;
    delta += Math.floor(delta / count);

    for (; delta > ((BASE - T_MIN) * T_MAX) >> 1; k += BASE) {
        delta = Math.floor(delta / (BASE - T_MIN));
    }

    return k + Math.floor(((BASE - T_MIN + 1) * delta) / (delta + SKEW));
}

function threshold(k: number, bias: number): number {
    return Math.min(Math.max(k - bias, T_MIN), T_MAX);
}

/** Encodes code points as Punycode, without the `xn--` prefix. */
export function encode(input: readonly number[]): string {
    const basic = input.filter((cp) => cp < INITIAL_N);
    let output = String.fromCharCode(...basic) + (basic.length ? '-' : '');
    let n = INITIAL_N;
    let delta = 0;
    let bias = INITIAL_BIAS;

    for (let handled = basic.length; handled < input.length; delta++, n++) {
        const next = Math.min(...input.filter((cp) => cp >= n));

        delta += (next - n) * (handled + 1);
        n = next;

        for (const cp of input) {
            if (cp < n) {
                delta++;
            }

            if (cp !== n) {
                continue;
            }

            // Write delta as a variable-length integer.
            let q = delta;

            for (let k = BASE; ; k += BASE) {
                const t = threshold(k, bias);

                if (q < t) {
                    break;
                }

                output += DIGITS[t + ((q - t) % (BASE - t))];
                q = Math.floor((q - t) / (BASE - t));
            }

            output += DIGITS[q];
            bias = adapt(delta, handled + 1, handled === basic.length);
            delta = 0;
            handled++;
        }
    }

    return output;
}

/** Decodes ASCII Punycode (without the `xn--` prefix); returns `undefined` when it is malformed. */
export function decode(input: string): number[] | undefined {
    // Everything before the last hyphen is copied as it is.
    const delimiter = input.lastIndexOf('-');
    const output = Array.from(input.slice(0, Math.max(delimiter, 0)), (char) => char.charCodeAt(0));
    let n = INITIAL_N;
    let bias = INITIAL_BIAS;
    let i = 0;

    for (let index = delimiter + 1; index < input.length; i++) {
        const previous = i;

        // Read a variable-length integer into i.
        for (let weight = 1, k = BASE; ; k += BASE) {
            const digit = index < input.length ? DIGITS.indexOf(input[index++].toLowerCase()) : -1;

            i += digit * weight;

            // Not a digit, input ended inside an integer, or overflow.
            if (digit < 0 || i > MAX_INT) {
                return undefined;
            }

            const t = threshold(k, bias);

            if (digit < t) {
                break;
            }

            weight *= BASE - t;
        }

        bias = adapt(i - previous, output.length + 1, previous === 0);
        n += Math.floor(i / (output.length + 1));

        // Surrogates are refused as well: in a string, a pair of them could
        // not be told apart from the character the pair stands for.
        if (n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) {
            return undefined;
        }

        i %= output.length + 1;
        output.splice(i, 0, n);
    }

    return output;
}

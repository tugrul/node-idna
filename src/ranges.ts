/**
 * A lookup table over the code point space.
 *
 * `starts` is sorted; `values[i]` applies from `starts[i]` up to, but not
 * including, `starts[i + 1]`.
 */
export interface Table<T = string> {
    readonly starts: readonly number[];
    readonly values: readonly T[];
}

/** Restores a sorted list that is stored as the gaps between its entries. */
export function unpack(deltas: readonly number[]): number[] {
    let value = 0;

    return deltas.map((delta) => (value += delta));
}

/** Expands a string holding one letter per range: `a` is `names[0]`, `b` is `names[1]`, ... */
export function expand<T extends string>(codes: string, names: readonly T[]): T[] {
    return Array.from(codes, (code) => names[code.charCodeAt(0) - 97]);
}

/** Value assigned to `cp`, or `undefined` when `cp` lies before the first range. */
export function lookup<T>(table: Table<T>, cp: number): T | undefined {
    const { starts, values } = table;
    let low = 0;
    let high = starts.length;

    // Binary search for the last range that starts at or before cp.
    while (low < high) {
        const middle = (low + high) >>> 1;

        if (starts[middle] <= cp) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }

    return values[low - 1];
}

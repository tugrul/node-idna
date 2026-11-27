import { both, idna2003Only, idna2008Only } from './data/legacy.ts';
import { lookup } from './ranges.ts';

/** Result of {@link getLabel}; `UNDEF` means the table does not list the code point. */
export type Label = 'PVALID' | 'CONTEXTO' | 'DISALLOWED' | 'UNDEF';

const tables = [
    [true, true, both],
    [true, false, idna2003Only],
    [false, true, idna2008Only],
] as const;

/**
 * Looks up a code point in the IDNA2003/IDNA2008 comparison tables that
 * ICANN published for the IDN ccTLD Fast Track (generated from Unicode 5.2).
 *
 * The two flags select the table: characters valid under both protocols
 * (`true, true`), under IDNA2003 only (`true, false`) or under IDNA2008
 * only (`false, true`).
 *
 * This is the original API of this package, kept as it was. Use
 * `getCodepointClass` for the IDNA2008 class in current Unicode.
 *
 * @throws Error when both flags are `false`: there is no such table.
 */
export function getLabel(code: number, idna2003: boolean, idna2008: boolean): Label {
    const table = tables.find((entry) => entry[0] === idna2003 && entry[1] === idna2008)?.[2];

    if (!table) {
        throw new Error('table is not exists');
    }

    return (Number.isInteger(code) && lookup(table, code)) || 'UNDEF';
}

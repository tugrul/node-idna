// The ICANN IDN ccTLD Fast Track tables (generated from Unicode 5.2) that idna 0.0.1 shipped as
// codes.json. They are frozen so that getLabel() keeps returning what it always did; this includes
// a quirk of the 0.0.1 generator, which dropped the last run of every label (U+30FB for example).
import { expand, unpack } from '../ranges.ts';

const labels = ['UNDEF', 'PVALID', 'CONTEXTO', 'DISALLOWED'] as const;

/** Code points valid under both IDNA2003 and IDNA2008. */
export const both = {
    starts: /*#__PURE__*/ unpack([
        0,48,10,39,26,60,1,40,23,1,8,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1,1,2,1,1,1,1,1,1,3,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,2,
        1,1,1,2,1,3,2,4,1,2,1,3,3,2,1,2,1,1,1,1,1,2,1,1,2,1,1,2,1,3,1,1,1,2,3,1,7,10,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,4,1,3,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,28,94,11,9,
        4,12,26,1,1,1,17,64,2,1,3,9,17,16,5,1,26,1,27,22,1,12,8,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,3,1,60,48,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,4,4,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1,7,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,73,1,7,38,10,17,1,23,1,
        3,1,1,1,2,1,1,11,27,5,3,2,44,26,6,21,10,10,4,7,4,91,1,8,2,10,1,4,2,10,5,17,29,3,27,53,50,
        335,3,1,53,2,18,2,5,11,4,2,10,17,3,1,8,2,2,2,22,1,7,1,1,3,4,2,1,1,7,2,2,2,3,9,1,8,4,2,12,16,
        1,2,6,4,2,2,22,1,7,1,1,2,1,2,2,2,1,1,5,4,2,2,3,14,1,9,15,12,3,1,7,1,1,1,3,1,22,1,7,1,2,1,5,
        2,10,1,3,1,3,2,1,15,1,5,10,17,3,1,8,2,2,2,22,1,7,1,2,2,4,2,8,3,2,2,3,8,2,7,3,4,10,18,2,1,6,
        3,3,1,4,3,2,1,1,1,2,3,2,3,3,3,8,1,3,4,5,3,3,1,4,9,1,15,9,17,3,1,8,1,3,1,23,1,10,1,5,4,7,1,3,
        1,4,7,2,9,2,4,10,18,2,1,8,1,3,1,23,1,10,1,5,4,7,1,3,1,4,7,2,7,1,1,2,4,10,18,2,1,8,1,3,1,23,
        1,16,4,6,2,3,1,4,9,1,8,2,4,10,18,2,1,18,3,24,1,9,1,1,2,7,3,1,4,6,1,1,1,8,18,2,13,50,1,7,5,
        15,1,10,39,2,1,1,2,2,1,1,2,1,6,4,1,7,1,3,1,1,1,1,2,2,1,6,1,6,1,3,2,5,1,1,1,6,2,10,38,1,10,1,
        12,2,6,10,11,1,1,1,1,1,4,5,1,4,1,4,1,4,1,4,1,4,1,12,1,1,6,2,1,1,5,7,1,3,1,6,4,3,1,4,1,4,1,4,
        1,4,1,4,1,12,1,3,9,1,57,34,1,5,1,2,1,7,3,4,6,10,6,10,118,41,263,7,1,63,1,1,1,4,2,7,1,1,1,4,
        2,39,1,1,1,4,2,31,1,1,1,4,2,7,1,1,1,4,2,7,1,7,1,23,1,31,1,1,1,4,2,7,1,39,1,19,69,85,12,620,
        2,8,10,26,5,75,21,13,1,7,11,21,11,20,12,13,1,3,1,2,12,52,2,30,3,1,4,1,3,10,38,10,6,88,8,42,
        1367,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,5,7,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,
        1,1,1,1,1,1,1,1,1,1,1,1,6,8,8,6,10,8,8,8,8,6,10,8,8,8,8,1,1,1,1,1,1,1,1,1,1,1,1,1,51,2,4,1,
        15,1,9,3,3,2,8,3,1,4,14,1,4110,3,34,4,14,1,4,86,2,2,2,2,2,90,1,3,6,40,115,24,56,16,512,6582,
        74,20902,90,1165,1907,11172,8810,2,1,1,1,2,10,1,1,1,1,2,2,3,244,1,769,4,79,1,1164,31,17,17,
        1,8,222,38,
    ]),
    values: /*#__PURE__*/ expand(
        'ababacababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababacabab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'ababababababababababcababacabababababacbabababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'abababababababababababababababababababababababababababababababababababababababababababababababab' +
        'ababababababababababababababababababababababababababababababababababababababa',
        labels,
    ),
};

/** Code points valid under IDNA2003 but not under IDNA2008. */
export const idna2003Only = {
    starts: /*#__PURE__*/ unpack([
        0,46,1,18,26,70,7,1,1,1,2,1,1,1,2,4,1,4,1,3,1,23,1,31,1,458,4,12,6,6,2,5,7,1,1,264,1,139,1,
        5,2,54,1,153,6,41,2,51,1,1,1,2,1,72,1,14,1,3,1,32,1,41,4,102,1,9,1,10,1,22,14,598,2,10,1,
        129,9,373,1,127,3,513,1,74,1,15,1,10,2,165,10,2,11,2,6,10,11,1,1,1,1,1,4,71,1,56,8,1,6,2,1,
        122,6,80,38,53,1,4,90,5,68,5,82,359,28,752,2,44,2,78,6,68,2,125,2,30,3,1,4,36,6,1,4,2053,1,
        1,5,1,12,3,1,8,3,2,1,2,4,1,1,1,8,3,9,77,8,1,9,30,27,25,1,3,1,11,1,2,2,5,2,3,1,1,1,1,1,1,1,4,
        1,3,1,7,1,6,4,5,2,52,4,12,156,2,1,2,248,2,164,49,39,25,11,160,20,1,276,2,2,1,101,2,10,119,4,
        1,4,2,28,1,35,1,1,1,4,3,1,1,7,2,52,3,24,1,14,17,28,4,540,1,103,3,101,1,35,896,26,1,4,1,83,
        270,1,1,2,3,34,4,8,1,1,3,1,1,3,96,1,239,2,237,1,29200,55,22647,2,261,2,1241,4,29,1,8,1,
        52405,246,10,39,3,52,7,14,8,64,
    ]),
    values: /*#__PURE__*/ expand(
        'adadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadad' +
        'adadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadad' +
        'adadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadadad' +
        'adadadadadada',
        labels,
    ),
};

/** Code points valid under IDNA2008 but not under IDNA2003. */
export const idna2008Only = {
    starts: /*#__PURE__*/ unpack([
        0,223,1,
    ]),
    values: /*#__PURE__*/ expand(
        'aba',
        labels,
    ),
};

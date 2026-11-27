export {
    alabel,
    checkBidi,
    checkHyphenOk,
    checkInitialCombiner,
    checkLabel,
    checkNfc,
    decode,
    encode,
    getCodepointClass,
    toASCII,
    toUnicode,
    ulabel,
    uts46Remap,
    validContextJ,
    validContextO,
    validLabelLength,
    validStringLength,
} from './core.ts';
export type { CodepointClass, DecodeOptions, EncodeOptions } from './core.ts';
export { unicodeVersion } from './data/idna.ts';
export { IDNABidiError, IDNAError, InvalidCodepoint, InvalidCodepointContext } from './errors.ts';
export type { IDNAErrorCode, IDNAErrorDetails } from './errors.ts';
export { getLabel } from './legacy.ts';
export type { Label } from './legacy.ts';

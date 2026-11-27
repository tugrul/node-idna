/** Stable identifiers of the rule an {@link IDNAError} reports. Message wording may change, these do not. */
export type IDNAErrorCode =
    | 'input_too_long'
    | 'label_too_long'
    | 'domain_too_long'
    | 'empty_label'
    | 'empty_domain'
    | 'not_nfc'
    | 'hyphen_3_4'
    | 'hyphen_start_end'
    | 'leading_combiner'
    | 'disallowed_codepoint'
    | 'contextj'
    | 'contexto'
    | 'bidi_rule_1'
    | 'bidi_rule_2'
    | 'bidi_rule_3'
    | 'bidi_rule_4'
    | 'bidi_rule_5'
    | 'bidi_rule_6'
    | 'bidi_unknown_direction'
    | 'invalid_alabel'
    | 'non_canonical_alabel'
    | 'uts46_disallowed'
    | 'uts46_std3';

/** Where a failure happened, when it can be pinned on a single character. */
export interface IDNAErrorDetails {
    /** The label (or, for the UTS #46 mapping, the domain) that was being processed. */
    text?: string;
    /** The offending code point. */
    codepoint?: number;
    /** 1-based position of that code point in `text`, counted in code points. */
    position?: number;
}

/** Base class of all errors thrown for input that is not a valid internationalized domain name. */
export class IDNAError extends Error {
    override name = 'IDNAError';
    readonly code: IDNAErrorCode;
    readonly text?: string;
    readonly codepoint?: number;
    readonly position?: number;

    constructor(message: string, code: IDNAErrorCode, details: IDNAErrorDetails = {}) {
        super(message);
        this.code = code;
        this.text = details.text;
        this.codepoint = details.codepoint;
        this.position = details.position;
    }
}

/** A label mixes left-to-right and right-to-left characters in a way RFC 5893 forbids. */
export class IDNABidiError extends IDNAError {
    override name = 'IDNABidiError';
}

/** A label contains a code point that is disallowed or unassigned. */
export class InvalidCodepoint extends IDNAError {
    override name = 'InvalidCodepoint';
}

/** A code point is only allowed in certain contexts and this is not one of them. */
export class InvalidCodepointContext extends IDNAError {
    override name = 'InvalidCodepointContext';
}

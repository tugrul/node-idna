import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as idna from '../src/index.ts';

const r = '\u05d0'; // bidi class R
const an = '\u0660'; // bidi class AN
const nsm = '\u0610'; // bidi class NSM

function caught(fn: () => unknown): idna.IDNAError {
    try {
        fn();
    } catch (error) {
        assert.ok(error instanceof idna.IDNAError);

        return error;
    }

    assert.fail('nothing was thrown');
}

describe('IDNAError', () => {
    it('has a code for every rule', () => {
        const triggers: Record<idna.IDNAErrorCode, () => unknown> = {
            input_too_long: () => idna.encode('a'.repeat(1025)),
            label_too_long: () => idna.alabel('a'.repeat(64)),
            domain_too_long: () => idna.encode(Array(4).fill('a'.repeat(63)).join('.')),
            empty_label: () => idna.encode('a..b'),
            empty_domain: () => idna.encode(''),
            not_nfc: () => idna.alabel('e\u0301xample'),
            hyphen_3_4: () => idna.alabel('ab--cd'),
            hyphen_start_end: () => idna.alabel('-abc'),
            leading_combiner: () => idna.alabel('\u0301abc'),
            disallowed_codepoint: () => idna.alabel('abcŁ'),
            contextj: () => idna.alabel('a\u200cb'),
            contexto: () => idna.alabel('a·b'),
            bidi_rule_1: () => idna.checkBidi(an + r),
            bidi_rule_2: () => idna.checkBidi(r + 'a'),
            bidi_rule_3: () => idna.checkBidi(r + '-'),
            bidi_rule_4: () => idna.checkBidi(r + an + '0'),
            bidi_rule_5: () => idna.alabel('a' + r),
            bidi_rule_6: () => idna.checkBidi('a-', true),
            bidi_unknown_direction: () => idna.checkBidi('a\u0378'), // unassigned
            invalid_alabel: () => idna.ulabel('xn--'),
            non_canonical_alabel: () => idna.ulabel('xn---bbk'),
            uts46_disallowed: () => idna.uts46Remap('a\u0080'),
            uts46_std3: () => idna.uts46Remap('a_b'),
        };

        for (const [code, trigger] of Object.entries(triggers)) {
            assert.equal(caught(trigger).code, code);
        }
    });

    it('tells which character is at fault', () => {
        const cases: [trigger: () => unknown, type: typeof idna.IDNAError, text: string, codepoint: number, position: number][] = [
            [() => idna.alabel('abcŁ'), idna.InvalidCodepoint, 'abcŁ', 0x141, 4],
            [() => idna.alabel('a\u200cb'), idna.InvalidCodepointContext, 'a\u200cb', 0x200c, 2],
            [() => idna.alabel('a·b'), idna.InvalidCodepointContext, 'a·b', 0xb7, 2],
            [() => idna.alabel('\u0301abc'), idna.IDNAError, '\u0301abc', 0x301, 1],
            [() => idna.checkBidi(an + r), idna.IDNABidiError, an + r, 0x660, 1],
            [() => idna.checkBidi(r + 'a'), idna.IDNABidiError, r + 'a', 0x61, 2],
            [() => idna.checkBidi(r + '-' + nsm), idna.IDNABidiError, r + '-' + nsm, 0x2d, 2],
            [() => idna.checkBidi(r + an + '0'), idna.IDNABidiError, r + an + '0', 0x30, 3],
            [() => idna.alabel('a' + r), idna.IDNABidiError, 'a' + r, 0x5d0, 2],
            [() => idna.checkBidi('a-', true), idna.IDNABidiError, 'a-', 0x2d, 2],
            [() => idna.uts46Remap('a\u0080'), idna.InvalidCodepoint, 'a\u0080', 0x80, 2],
            [() => idna.uts46Remap('a_b'), idna.InvalidCodepoint, 'a_b', 0x5f, 2],
            [() => idna.uts46Remap('a\uff3fb'), idna.InvalidCodepoint, 'a\uff3fb', 0xff3f, 2],
            [() => idna.encode('a_b', { uts46: true, std3Rules: true }), idna.InvalidCodepoint, 'a_b', 0x5f, 2],
        ];

        for (const [trigger, type, text, codepoint, position] of cases) {
            const error = caught(trigger);

            assert.equal(error.constructor, type);
            assert.equal(error.name, type.name);
            assert.deepEqual([error.text, error.codepoint, error.position], [text, codepoint, position]);
            assert.equal(Array.from(error.text!)[position - 1].codePointAt(0), codepoint);

            // Where the message quotes a position, it is the same one.
            const quoted = /position (\d+)/.exec(error.message);

            assert.equal(Number(quoted?.[1] ?? position), position);
        }
    });

    it('leaves the details undefined when no single character is at fault', () => {
        for (const trigger of [
            () => idna.encode('a..b'),
            () => idna.encode(''),
            () => idna.alabel('a'.repeat(64)),
            () => idna.alabel('ab--cd'),
            () => idna.alabel('-abc'),
            () => idna.ulabel('xn--'),
        ]) {
            const error = caught(trigger);

            assert.ok(error.code);
            assert.deepEqual([error.text, error.codepoint, error.position], [undefined, undefined, undefined]);
        }
    });

    it('is the base class of the specific errors', () => {
        for (const type of [idna.IDNABidiError, idna.InvalidCodepoint, idna.InvalidCodepointContext]) {
            const error = new type('message', 'empty_label');

            assert.ok(error instanceof idna.IDNAError);
            assert.ok(error instanceof Error);
            assert.equal(error.message, 'message');
        }
    });
});

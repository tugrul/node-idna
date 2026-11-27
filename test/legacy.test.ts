import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getLabel } from '../src/index.ts';

// The first six tests are the test suite of idna 0.0.1, unchanged.
describe('getLabel', () => {
    it('should throw error for non-exists table', () => {
        assert.throws(() => getLabel(49, false, false));
    });

    it('should not throw for exists table', () => {
        assert.doesNotThrow(() => getLabel(49, false, true));
        assert.doesNotThrow(() => getLabel(49, true, false));
        assert.doesNotThrow(() => getLabel(49, true, true));
    });

    it('should return UNDEF for not defined codes in tables', () => {
        assert.equal('UNDEF', getLabel(45, true, true));
        assert.equal('UNDEF', getLabel(2785, true, true));
        assert.equal('UNDEF', getLabel(49, false, true));
        assert.equal('UNDEF', getLabel(21, true, false));
    });

    it('should return PVALID for defined codes in tables', () => {
        assert.equal('PVALID', getLabel(49, true, true));
        assert.equal('PVALID', getLabel(224, true, true));
        assert.equal('PVALID', getLabel(255, true, true));
        assert.equal('PVALID', getLabel(1005, true, true));
        assert.equal('PVALID', getLabel(2795, true, true));
        assert.equal('PVALID', getLabel(223, false, true));
    });

    it('should return CONTEXTO for defined codes in tables', () => {
        assert.equal('CONTEXTO', getLabel(183, true, true));
        assert.equal('CONTEXTO', getLabel(885, true, true));
        assert.equal('CONTEXTO', getLabel(1523, true, true));
        assert.equal('CONTEXTO', getLabel(1524, true, true));
        assert.equal('CONTEXTO', getLabel(1637, true, true));
    });

    it('should return DISALLOWED for defined codes in tables', () => {
        assert.equal('DISALLOWED', getLabel(46, true, false));
        assert.equal('DISALLOWED', getLabel(65, true, false));
        assert.equal('DISALLOWED', getLabel(66, true, false));
        assert.equal('DISALLOWED', getLabel(90, true, false));
        assert.equal('DISALLOWED', getLabel(6101, true, false));
    });

    it('keeps the error message of 0.0.1', () => {
        assert.throws(() => getLabel(49, false, false), { name: 'Error', message: 'table is not exists' });
    });

    it('covers the edges of ranges', () => {
        assert.equal(getLabel(47, true, true), 'UNDEF');
        assert.equal(getLabel(48, true, true), 'PVALID');
        assert.equal(getLabel(57, true, true), 'PVALID');
        assert.equal(getLabel(58, true, true), 'UNDEF');
        assert.equal(getLabel(0x1044d, true, true), 'PVALID');
        assert.equal(getLabel(0x1044e, true, true), 'UNDEF');
    });

    it('returns UNDEF for anything that is not a code point', () => {
        assert.equal(getLabel(-1, true, true), 'UNDEF');
        assert.equal(getLabel(0x110000, true, true), 'UNDEF');
        assert.equal(getLabel(48.5, true, true), 'UNDEF');
        assert.equal(getLabel(NaN, true, true), 'UNDEF');
    });
});

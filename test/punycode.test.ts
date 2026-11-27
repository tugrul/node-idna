import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decode, encode } from '../src/punycode.ts';

const codePoints = (text: string) => Array.from(text, (char) => char.codePointAt(0)!);

// Sample strings from RFC 3492 section 7.1, and a few short ones.
const vectors: [string, string][] = [
    ['\u0644\u064a\u0647\u0645\u0627\u0628\u062a\u0643\u0644\u0645\u0648\u0634\u0639\u0631\u0628\u064a\u061f', 'egbpdaj6bu4bxfgehfvwxn'],
    ['他们为什么不说中文', 'ihqwcrb4cv8a8dqg056pqjye'],
    ['почемужеонинеговорятпорусски', 'b1abfaaepdrnnbgefbadotcwatmq2g4l'],
    ['TạisaohọkhôngthểchỉnóitiếngViệt', 'TisaohkhngthchnitingVit-kjcr8268qyxafd2f1b9g'],
    ['3年B組金八先生', '3B-ww4c5e180e575a65lsy2b'],
    ['安室奈美恵-with-SUPER-MONKEYS', '-with-SUPER-MONKEYS-pc58ag80a8qai00g7n9n'],
    ['Hello-Another-Way-それぞれの場所', 'Hello-Another-Way--fc4qua05auwb3674vfr0b'],
    ['ひとつ屋根の下2', '2-u9tlzr9756bt3uc0v'],
    ['MajiでKoiする5秒前', 'MajiKoi5-783gue6qz075azm5e'],
    ['パフィーdeルンバ', 'de-jg4avhby1noc0d'],
    ['そのスピードで', 'd9juau41awczczp'],
    ['-> $1.00 <-', '-> $1.00 <--'],
    ['bücher', 'bcher-kva'],
    ['ü', 'tda'],
    ['😀', 'e28h'],
    ['a𠀀b', 'ab-2x43a'],
];

describe('punycode', () => {
    it('encodes', () => {
        for (const [text, encoded] of vectors) {
            assert.equal(encode(codePoints(text)), encoded);
        }
    });

    it('decodes', () => {
        for (const [text, encoded] of vectors) {
            assert.deepEqual(decode(encoded), codePoints(text));
        }
    });

    it('reads digits case-insensitively', () => {
        assert.deepEqual(decode('TDA'), codePoints('ü'));
    });

    it('returns undefined for malformed input', () => {
        assert.equal(decode('b!'), undefined); // not a digit
        assert.equal(decode('9'), undefined); // ends inside an integer
        assert.equal(decode('99999999999'), undefined); // overflow
        assert.deepEqual(decode('dn32g'), [0x10ffff]);
        assert.equal(decode('en32g'), undefined); // one past U+10FFFF
        assert.equal(decode('ib9b'), undefined); // U+D800, a surrogate
    });
});

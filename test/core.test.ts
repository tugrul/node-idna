import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as idna from '../src/index.ts';
import { replacements, statuses } from '../src/data/uts46.ts';
import { lookup } from '../src/ranges.ts';

// Most of these cases come from the test suite of Python's idna package.

/** Internationalized top-level domains as U-label and A-label. */
const tlds: [string, string][] = [
    ['测试', 'xn--0zwm56d'],
    ['\u092a\u0930\u0940\u0915\u094d\u0937\u093e', 'xn--11b5bs3a9aj6g'],
    ['한국', 'xn--3e0b707e'],
    ['\u09ad\u09be\u09b0\u09a4', 'xn--45brj9c'],
    ['\u09ac\u09be\u0982\u09b2\u09be', 'xn--54b7fta0cc'],
    ['испытание', 'xn--80akhbyknj4f'],
    ['срб', 'xn--90a3ac'],
    ['테스트', 'xn--9t4b11yi5a'],
    ['\u0b9a\u0bbf\u0b99\u0bcd\u0b95\u0baa\u0bcd\u0baa\u0bc2\u0bb0\u0bcd', 'xn--clchc0ea0b2g2a9gcd'],
    ['\u05d8\u05e2\u05e1\u05d8', 'xn--deba0ad'],
    ['中国', 'xn--fiqs8s'],
    ['中國', 'xn--fiqz9s'],
    ['\u0c2d\u0c3e\u0c30\u0c24\u0c4d', 'xn--fpcrj9c3d'],
    ['\u0dbd\u0d82\u0d9a\u0dcf', 'xn--fzc2c9e2c'],
    ['測試', 'xn--g6w251d'],
    ['\u0aad\u0abe\u0ab0\u0aa4', 'xn--gecrj9c'],
    ['\u092d\u093e\u0930\u0924', 'xn--h2brj9c'],
    ['\u0622\u0632\u0645\u0627\u06cc\u0634\u06cc', 'xn--hgbk6aj7f53bba'],
    ['\u0baa\u0bb0\u0bbf\u0b9f\u0bcd\u0b9a\u0bc8', 'xn--hlcj6aya9esc7a'],
    ['укр', 'xn--j1amh'],
    ['香港', 'xn--j6w193g'],
    ['δοκιμή', 'xn--jxalpdlp'],
    ['\u0625\u062e\u062a\u0628\u0627\u0631', 'xn--kgbechtv'],
    ['台湾', 'xn--kprw13d'],
    ['台灣', 'xn--kpry57d'],
    ['\u0627\u0644\u062c\u0632\u0627\u0626\u0631', 'xn--lgbbat1ad8j'],
    ['\u0639\u0645\u0627\u0646', 'xn--mgb9awbf'],
    ['\u0627\u06cc\u0631\u0627\u0646', 'xn--mgba3a4f16a'],
    ['\u0627\u0645\u0627\u0631\u0627\u062a', 'xn--mgbaam7a8h'],
    ['\u067e\u0627\u06a9\u0633\u062a\u0627\u0646', 'xn--mgbai9azgqp6j'],
    ['\u0627\u0644\u0627\u0631\u062f\u0646', 'xn--mgbayh7gpa'],
    ['\u0628\u06be\u0627\u0631\u062a', 'xn--mgbbh1a71e'],
    ['\u0627\u0644\u0645\u063a\u0631\u0628', 'xn--mgbc0a9azcg'],
    ['\u0627\u0644\u0633\u0639\u0648\u062f\u064a\u0629', 'xn--mgberp4a5d4ar'],
    ['გე', 'xn--node'],
    ['ไทย', 'xn--o3cw4h'],
    ['\u0633\u0648\u0631\u064a\u0629', 'xn--ogbpf8fl'],
    ['рф', 'xn--p1ai'],
    ['\u062a\u0648\u0646\u0633', 'xn--pgbs0dh'],
    ['\u0a2d\u0a3e\u0a30\u0a24', 'xn--s9brj9c'],
    ['\u0645\u0635\u0631', 'xn--wgbh1c'],
    ['\u0642\u0637\u0631', 'xn--wgbl6a'],
    ['\u0b87\u0bb2\u0b99\u0bcd\u0b95\u0bc8', 'xn--xkc2al3hye2a'],
    ['\u0b87\u0ba8\u0bcd\u0ba4\u0bbf\u0baf\u0bbe', 'xn--xkc2dl3a5ee0h'],
    ['新加坡', 'xn--yfro4i67o'],
    ['\u0641\u0644\u0633\u0637\u064a\u0646', 'xn--ygbi2ammx'],
    ['テスト', 'xn--zckzah'],
    ['қаз', 'xn--80ao21a'],
    ['\u0645\u0644\u064a\u0633\u064a\u0627', 'xn--mgbx4cd0ab'],
    ['мон', 'xn--l1acc'],
    ['\u0633\u0648\u062f\u0627\u0646', 'xn--mgbpl2fh'],
];

const throwsCode = (fn: () => unknown, code: idna.IDNAErrorCode) => assert.throws(fn, { code });

describe('alabel and ulabel', () => {
    it('convert the internationalized top-level domains', () => {
        for (const [u, a] of tlds) {
            assert.equal(idna.alabel(u), a);
            assert.equal(idna.ulabel(a), u);
        }
    });

    it('validate labels that need no conversion', () => {
        assert.equal(idna.alabel('abc'), 'abc');
        assert.equal(idna.alabel('ABC'), 'ABC');
        assert.equal(idna.ulabel('ABC'), 'abc');
        assert.equal(idna.ulabel('テスト'), 'テスト');
        assert.throws(() => idna.alabel('a_b'), idna.InvalidCodepoint);
    });

    it('reject A-labels that are malformed', () => {
        throwsCode(() => idna.ulabel('xn--'), 'invalid_alabel');
        throwsCode(() => idna.ulabel('xn--a-'), 'invalid_alabel');
        throwsCode(() => idna.ulabel('xn--a!'), 'invalid_alabel');
    });

    // "xn---bbk" decodes to the same text as "xn--bbk". Accepting it would let
    // two different names on the wire display the same.
    it('reject A-labels that are not the canonical encoding', () => {
        assert.equal(idna.ulabel('xn--bbk'), 'ま');
        assert.equal(idna.encode('xn--bbk'), 'xn--bbk');

        for (const label of ['xn---bbk', 'XN---BBK']) {
            throwsCode(() => idna.ulabel(label), 'non_canonical_alabel');
        }

        assert.throws(() => idna.alabel('xn---bbk'), idna.IDNAError);
        assert.throws(() => idna.encode('xn---bbk.example'), idna.IDNAError);
        assert.throws(() => idna.decode('xn---bbk.example'), idna.IDNAError);
        assert.equal(idna.decode('XN---BBK.example', { display: true }), 'xn---bbk.example');
    });

    it('ignore ASCII case in A-labels', () => {
        assert.equal(idna.ulabel('XN--MNCHEN-3YA'), 'münchen');
        assert.equal(idna.ulabel('xn--Mnchen-3ya'), 'münchen');
    });

    it('reject A-labels that decode to surrogates', () => {
        throwsCode(() => idna.ulabel('xn--ib9b'), 'invalid_alabel');
    });
});

describe('length limits', () => {
    it('allow labels of up to 63 characters', () => {
        assert.equal(idna.validLabelLength('a'.repeat(63)), true);
        assert.equal(idna.validLabelLength('a'.repeat(64)), false);
        assert.equal(idna.encode('a'.repeat(63)), 'a'.repeat(63));
        throwsCode(() => idna.encode('a'.repeat(64)), 'label_too_long');
    });

    it('allow domains of up to 253 characters, plus a trailing dot', () => {
        assert.equal(idna.validStringLength('a'.repeat(253), false), true);
        assert.equal(idna.validStringLength('a'.repeat(254), false), false);
        assert.equal(idna.validStringLength('a'.repeat(254), true), true);
        throwsCode(() => idna.encode(Array(4).fill('a'.repeat(63)).join('.')), 'domain_too_long');
    });

    // decode() does not check the exact DNS limit, encode() does.
    it('are enforced exactly by encode only', () => {
        const domain = 'aaa.'.repeat(63) + 'aa'; // 254 characters
        const dotted = domain.slice(0, -1) + '.';

        assert.equal(idna.decode(domain, { strict: true }), domain);
        throwsCode(() => idna.encode(domain, { strict: true }), 'domain_too_long');
        assert.equal(idna.encode(idna.decode(dotted, { strict: true }), { strict: true }), dotted);
    });

    it('count code points, not UTF-16 code units', () => {
        assert.equal(idna.validLabelLength('𠀀'.repeat(63)), true);
        assert.equal(idna.validLabelLength('𠀀'.repeat(64)), false);
    });

    // Labels made of contextual code points must not get to run the
    // contextual rules, which look at the whole label for each of them.
    it('reject oversized input before validating it', () => {
        for (const input of ['\u0660'.repeat(8000), '・'.repeat(8000) + '漢']) {
            const start = performance.now();

            throwsCode(() => idna.encode(input), 'input_too_long');
            throwsCode(() => idna.decode(input), 'input_too_long');
            throwsCode(() => idna.checkLabel(input), 'input_too_long');
            throwsCode(() => idna.alabel(input), 'input_too_long');
            throwsCode(() => idna.ulabel(input), 'input_too_long');
            assert.ok(performance.now() - start < 1000);
        }

        throwsCode(() => idna.checkLabel('・'.repeat(300) + '漢'), 'label_too_long');
    });
});

describe('checkBidi', () => {
    const l = 'a';
    const r = '\u05d0';
    const al = '\u0627';
    const an = '\u0660';
    const en = '0';
    const es = '-';
    const cs = ',';
    const et = '$';
    const on = '!';
    const bn = '\u200c';
    const nsm = '\u0610';
    const ws = ' ';

    it('rule 1: starts with L, R or AL', () => {
        assert.ok(idna.checkBidi(l));
        assert.ok(idna.checkBidi(r));
        assert.ok(idna.checkBidi(al));
        assert.throws(() => idna.checkBidi(an), idna.IDNABidiError);
    });

    it('rule 2: classes allowed in a right-to-left label', () => {
        for (const ok of [r + al, r + an, r + en, r + es + al, r + cs + al, r + et + al, r + on + al, r + bn + al, r + nsm]) {
            assert.ok(idna.checkBidi(ok));
        }

        assert.throws(() => idna.checkBidi(r + l), idna.IDNABidiError);
        assert.throws(() => idna.checkBidi(r + ws), idna.IDNABidiError);
    });

    it('rule 3: ending of a right-to-left label', () => {
        for (const ok of [r + al, r + en, r + an, r + nsm, r + nsm + nsm]) {
            assert.ok(idna.checkBidi(ok));
        }

        assert.throws(() => idna.checkBidi(r + on), idna.IDNABidiError);
    });

    it('rule 4: no mixing of European and Arabic numbers', () => {
        assert.ok(idna.checkBidi(r + en));
        assert.ok(idna.checkBidi(r + an));
        assert.throws(() => idna.checkBidi(r + en + an), idna.IDNABidiError);
        assert.throws(() => idna.checkBidi(r + an + en), idna.IDNABidiError);
    });

    it('rule 5: classes allowed in a left-to-right label', () => {
        for (const ok of [l + en, l + es + l, l + cs + l, l + et + l, l + on + l, l + bn + l, l + nsm]) {
            assert.ok(idna.checkBidi(ok, true));
        }
    });

    it('rule 6: ending of a left-to-right label', () => {
        for (const ok of [l + l, l + en, l + en + nsm, l + en + nsm + nsm]) {
            assert.ok(idna.checkBidi(ok, true));
        }

        assert.throws(() => idna.checkBidi(l + cs, true), idna.IDNABidiError);
    });

    it('only applies to labels with right-to-left characters by default', () => {
        assert.ok(idna.checkBidi(l + cs));
    });
});

describe('label checks', () => {
    it('checkInitialCombiner', () => {
        assert.ok(idna.checkInitialCombiner('a'));
        assert.ok(idna.checkInitialCombiner('a\u0300'));
        assert.ok(idna.checkInitialCombiner(''));
        assert.throws(() => idna.checkInitialCombiner('\u0300a'), idna.IDNAError);
    });

    it('checkHyphenOk', () => {
        assert.ok(idna.checkHyphenOk('abc'));
        assert.ok(idna.checkHyphenOk('a--b'));
        assert.ok(idna.checkHyphenOk(''));

        for (const label of ['aa--', 'a-', '-a', '-']) {
            assert.throws(() => idna.checkHyphenOk(label), idna.IDNAError);
        }
    });

    it('checkNfc', () => {
        idna.checkNfc('é');
        throwsCode(() => idna.checkNfc('e\u0301'), 'not_nfc');
    });

    it('validContextJ', () => {
        const zwnj = '\u200c';
        const zwj = '\u200d';
        const virama = '\u094d';

        assert.equal(idna.validContextJ(zwnj, 0), false);
        assert.equal(idna.validContextJ('a' + zwnj, 1), false);
        assert.equal(idna.validContextJ(virama + zwnj, 1), true);

        assert.equal(idna.validContextJ(zwj, 0), false);
        assert.equal(idna.validContextJ('a' + zwj, 1), false);
        assert.equal(idna.validContextJ(virama + zwj, 1), true);

        // Between joining characters, with transparent ones skipped.
        assert.equal(idna.validContextJ('\u0628' + zwnj + '\u0628', 1), true);
        assert.equal(idna.validContextJ('\u0628\u0610' + zwnj + '\u0610\u0628', 2), true);
        assert.equal(idna.validContextJ('\u0628' + zwnj + 'a', 1), false);
        assert.equal(idna.validContextJ('\u0628' + zwj + '\u0628', 1), false);

        assert.equal(idna.validContextJ('a', 0), false);
    });

    it('validContextO', () => {
        const middleDot = '·';
        const keraia = '͵';
        const geresh = '\u05f3';
        const gershayim = '\u05f4';
        const katakanaMiddleDot = '・';
        const arabicDigit = '\u0660';
        const extendedArabicDigit = '۰';

        assert.equal(idna.validContextO('l' + middleDot + 'l', 1), true);
        assert.equal(idna.validContextO(middleDot + 'l', 1), false);
        assert.equal(idna.validContextO('l' + middleDot, 0), false);
        assert.equal(idna.validContextO(middleDot, 0), false);
        assert.equal(idna.validContextO('l' + middleDot + 'a', 1), false);

        assert.equal(idna.validContextO(keraia + 'α', 0), true);
        assert.equal(idna.validContextO(keraia + 'a', 0), false);
        assert.equal(idna.validContextO(keraia, 0), false);
        assert.equal(idna.validContextO('α' + keraia, 1), false);

        assert.equal(idna.validContextO('\u05d0' + geresh, 1), true);
        assert.equal(idna.validContextO('a' + geresh, 1), false);
        assert.equal(idna.validContextO('\u05d0' + gershayim, 1), true);
        assert.equal(idna.validContextO('a' + gershayim, 1), false);

        assert.equal(idna.validContextO('ァ' + katakanaMiddleDot + 'ァ', 1), true);
        assert.equal(idna.validContextO('ぁ' + katakanaMiddleDot + 'ぁ', 1), true);
        assert.equal(idna.validContextO('漢' + katakanaMiddleDot + '漢', 1), true);
        assert.equal(idna.validContextO('漢' + katakanaMiddleDot + 'a', 1), true);
        assert.equal(idna.validContextO('a' + katakanaMiddleDot + 'a', 1), false);

        assert.equal(idna.validContextO(arabicDigit + arabicDigit, 0), true);
        assert.equal(idna.validContextO(arabicDigit + extendedArabicDigit, 0), false);
        assert.equal(idna.validContextO(extendedArabicDigit + extendedArabicDigit, 0), true);
        assert.equal(idna.validContextO(extendedArabicDigit + arabicDigit, 0), false);

        assert.equal(idna.validContextO('a', 0), false);
    });

    it('checkLabel reports joiners that are out of context', () => {
        for (const joiner of ['\u200c', '\u200d']) {
            assert.throws(() => idna.checkLabel('a' + joiner + 'a'), (error: idna.IDNAError) => {
                assert.ok(error instanceof idna.InvalidCodepointContext);
                assert.match(error.message, /not allowed at position 2/);

                return true;
            });
            assert.throws(() => idna.encode('a' + joiner + 'a'), idna.InvalidCodepointContext);

            idna.checkLabel('a\u094d' + joiner + 'a');
        }
    });

    it('checkLabel counts positions in code points', () => {
        assert.throws(() => idna.checkLabel('𠀀𠀀A'), { code: 'disallowed_codepoint', codepoint: 0x41, position: 3 });
    });
});

describe('encode', () => {
    it('converts domains', () => {
        assert.equal(idna.encode('xn--zckzah.xn--zckzah'), 'xn--zckzah.xn--zckzah');
        assert.equal(idna.encode('テスト.xn--zckzah'), 'xn--zckzah.xn--zckzah');
        assert.equal(idna.encode('テスト.テスト'), 'xn--zckzah.xn--zckzah');
        assert.equal(idna.encode('abc.abc'), 'abc.abc');
        assert.equal(idna.encode('xn--zckzah.abc'), 'xn--zckzah.abc');
        assert.equal(idna.encode('テスト.abc'), 'xn--zckzah.abc');
        assert.equal(idna.encode('\u0521\u0525\u0523-\u0523\u0523-----\u0521\u0523\u0523\u0523.aa'), 'xn---------90gglbagaar.aa');
        assert.equal(idna.encode('ドメイン.テスト'), 'xn--eckwd4c7c.xn--zckzah');
    });

    it('rejects what is not valid', () => {
        // U+0524 is an uppercase letter.
        assert.throws(() => idna.encode('\u0521\u0524\u0523-\u0523\u0523-----\u0521\u0523\u0523\u0523.aa'), idna.IDNAError);
        assert.throws(() => idna.encode('*'), idna.InvalidCodepoint);
        throwsCode(() => idna.encode(''), 'empty_domain');
        throwsCode(() => idna.encode('a..b'), 'empty_label');
        throwsCode(() => idna.encode('.'), 'empty_label');
    });

    it('keeps a trailing dot', () => {
        assert.equal(idna.encode('テスト.'), 'xn--zckzah.');
    });

    it('accepts the other label separators unless strict', () => {
        assert.equal(idna.encode('テスト\u3002テスト\uff0eテスト\uff61テスト'), 'xn--zckzah.xn--zckzah.xn--zckzah.xn--zckzah');
        assert.throws(() => idna.encode('テスト\u3002テスト', { strict: true }), idna.InvalidCodepoint);
    });

    it('applies the UTS #46 mapping on request', () => {
        assert.throws(() => idna.encode('Königsgäßchen'), { code: 'disallowed_codepoint', codepoint: 0x4b, position: 1 });
        assert.equal(idna.encode('Königsgäßchen', { uts46: true }), 'xn--knigsgchen-b4a3dun');
        assert.equal(idna.decode('xn--knigsgchen-b4a3dun'), 'königsgäßchen');
    });

    it('applies the STD3 rules during the mapping on request', () => {
        throwsCode(() => idna.encode('a_b', { uts46: true, std3Rules: true }), 'uts46_std3');
        throwsCode(() => idna.encode('a_b', { uts46: true }), 'disallowed_codepoint');
        assert.equal(idna.encode('a\u00adb', { uts46: true, std3Rules: true }), 'ab');
    });

    it('throws a TypeError for anything but a string', () => {
        for (const value of [42, null, undefined, ['a'], {}]) {
            assert.throws(() => idna.encode(value as string), TypeError);
            assert.throws(() => idna.decode(value as string), TypeError);
        }
    });
});

describe('decode', () => {
    it('converts domains', () => {
        assert.equal(idna.decode('xn--zckzah.xn--zckzah'), 'テスト.テスト');
        assert.equal(idna.decode('xn--d1acufc.xn--80akhbyknj4f'), 'домен.испытание');
        assert.equal(idna.decode('テスト.xn--zckzah'), 'テスト.テスト');
        assert.equal(idna.decode('テスト.テスト'), 'テスト.テスト');
        assert.equal(idna.decode('abc.abc'), 'abc.abc');
        assert.equal(idna.decode('xn---------90gglbagaar.aa'), '\u0521\u0525\u0523-\u0523\u0523-----\u0521\u0523\u0523\u0523.aa');
        assert.equal(idna.decode('XN--ZCKZAH.Example.'), 'テスト.example.');
    });

    it('rejects what is not valid', () => {
        const long = 'A.A.0.a.a.A.0.a.A.A.0.a.A.0A.2.a.A.A.0.a.A.0.A.a.A0.a.a.A.0.a.fB.A.A.a.A.A.B.A.A.a.A.A.B.A.A.a.A.A.0.a.A.a.a'
            + '.A.A.0.a.A.0.A.a.A0.a.a.A.0.a.fB.A.A.a.A.A.B.0A.A.a.A.A.B.A.A.a.A.A.a.A.A.B.A.A.a.A.0.a.B.A.A.a.A.B.A.a.A.A.5.a.A'
            + '.0.a.Ba.A.B.A.A.a.A.0.a.Xn--B.A.A.A.a';

        for (const domain of ['XN---------90GGLBAGAAC.AA', 'xn---------90gglbagaac.aa', 'xn--', long, 'xn--ukba655qaaaa14431eeaaba.c']) {
            assert.throws(() => idna.decode(domain), idna.IDNAError);
        }
    });

    // For showing a name to a user: what cannot be decoded is shown as it is on the wire.
    it('keeps undecodable A-labels with the display option', () => {
        assert.throws(() => idna.decode('a.b.c.xn--pokxncvks'), idna.IDNAError);
        assert.equal(idna.decode('a.b.c.xn--pokxncvks', { display: true }), 'a.b.c.xn--pokxncvks');
        assert.equal(idna.decode('xn--zckzah.xn--pokxncvks', { display: true }), 'テスト.xn--pokxncvks');
        assert.equal(idna.decode('xn--.example', { display: true }), 'xn--.example');
        assert.equal(idna.decode('XN--POKXNCVKS.example', { display: true }), 'xn--pokxncvks.example');
        assert.equal(idna.decode('xn--zckzah.xn--zckzah', { display: true }), 'テスト.テスト');
        assert.equal(idna.decode('xn--pokxncvks.', { display: true }), 'xn--pokxncvks.');
        assert.throws(() => idna.decode('-bad.example', { display: true }), idna.IDNAError);
    });
});

describe('uts46Remap', () => {
    const remap = idna.uts46Remap;

    it('maps, drops and keeps characters by status', () => {
        assert.equal(remap(''), '');
        assert.equal(remap('буквы'), 'буквы');
        assert.equal(remap('БуКвЫ'), 'буквы');
        assert.equal(remap('ab\uff23\uff24ef'), 'abcdef'); // fullwidth letters
        assert.equal(remap('a\u3002b\uff0ec\uff61d'), 'a.b.c.d'); // the other label separators
        assert.equal(remap('\u00ada\u00adb\u00ad'), 'ab'); // ignored
        assert.equal(remap('aßb'), 'aßb'); // deviation characters are kept
        assert.equal(remap('aςb'), 'aςb');
        assert.equal(remap('a\u200cb'), 'a\u200cb');
        assert.equal(remap('\u1e9e'), 'ß'); // capital sharp s
        assert.equal(remap('WWW.Example.COM'), 'www.example.com');
    });

    it('returns NFC', () => {
        assert.equal(remap('e\u0301'), 'é');
    });

    it('rejects disallowed characters', () => {
        assert.throws(() => remap('ab\ufffdc'), { name: 'InvalidCodepoint', code: 'uts46_disallowed', codepoint: 0xfffd, position: 3 });
        throwsCode(() => remap('a'.repeat(1025)), 'input_too_long');
    });

    // The reported code point and position are those of the input character,
    // also when the offending ASCII character is the result of a mapping.
    it('applies the STD3 rules unless told not to', () => {
        const cases: [domain: string, mapped: string, codepoint: number, position: number][] = [
            ['a_b', 'a_b', 0x5f, 2],
            ['A B', 'a b', 0x20, 2],
            ['a/b.c', 'a/b.c', 0x2f, 2],
            ['a\uff01b', 'a!b', 0xff01, 2], // FULLWIDTH EXCLAMATION MARK maps to "!"
            ['\u00a0x', ' x', 0xa0, 1], // NO-BREAK SPACE maps to a space
            ['a\u2100b', 'aa/cb', 0x2100, 2], // ACCOUNT OF maps to "a/c"
            ['a\u03b2_', 'a\u03b2_', 0x5f, 3],
            ['\u03b2\u0391a~', '\u03b2\u03b1a~', 0x7e, 4],
            ['~\u0391', '~\u03b1', 0x7e, 1],
        ];

        for (const [domain, mapped, codepoint, position] of cases) {
            assert.equal(remap(domain, false), mapped);
            assert.throws(() => remap(domain), { name: 'InvalidCodepoint', code: 'uts46_std3', text: domain, codepoint, position });
        }

        for (const [domain, mapped] of [
            ['a-b.c9', 'a-b.c9'],
            ['XN--80AK6AA92E.COM', 'xn--80ak6aa92e.com'],
            ['б\uff0eв\u3002г\uff61', 'б.в.г.'],
            ['\uff21\uff22\uff23', 'abc'],
        ]) {
            assert.equal(remap(domain), mapped);
            assert.equal(remap(domain, false), mapped);
        }
    });

    it('reports a disallowed character before an earlier STD3 violation', () => {
        throwsCode(() => remap('a_b\ufffd'), 'uts46_disallowed');
    });

    it('relies on a table where uppercase is the only ASCII mapping', () => {
        for (let cp = 0; cp < 0x80; cp++) {
            const char = String.fromCharCode(cp);
            const upper = char >= 'A' && char <= 'Z';

            assert.equal(lookup(statuses, cp), upper ? 'mapped' : 'valid');

            if (upper) {
                assert.equal(lookup(replacements, cp), char.toLowerCase());
            }
        }
    });
});

describe('getCodepointClass', () => {
    it('returns the IDNA2008 class', () => {
        assert.equal(idna.getCodepointClass(0x61), 'PVALID');
        assert.equal(idna.getCodepointClass(0xdf), 'PVALID');
        assert.equal(idna.getCodepointClass(0x41), 'DISALLOWED');
        assert.equal(idna.getCodepointClass(0x200d), 'CONTEXTJ');
        assert.equal(idna.getCodepointClass(0x30fb), 'CONTEXTO');
        assert.equal(idna.getCodepointClass(0x0378), 'UNASSIGNED');
        assert.equal(idna.getCodepointClass(0xffff), 'DISALLOWED');
        assert.equal(idna.getCodepointClass(0x10ffff), 'DISALLOWED');
    });

    it('throws for anything that is not a code point', () => {
        for (const value of [-1, 0x110000, 1.5, NaN]) {
            assert.throws(() => idna.getCodepointClass(value), RangeError);
        }
    });
});

describe('other exports', () => {
    it('toASCII and toUnicode are encode and decode', () => {
        assert.equal(idna.toASCII('テスト.example'), 'xn--zckzah.example');
        assert.equal(idna.toUnicode('xn--zckzah.example'), 'テスト.example');
    });

    it('unicodeVersion is the version of the tables', () => {
        assert.match(idna.unicodeVersion, /^\d+\.\d+\.\d+$/);
    });
});

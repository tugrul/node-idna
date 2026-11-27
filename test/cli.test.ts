import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { main } from '../src/cli.ts';
import { unicodeVersion } from '../src/index.ts';

/** Runs the command and collects what it prints. */
function run(argv: string[], input?: string) {
    const out: string[] = [];
    const err: string[] = [];
    const code = main(argv, {
        version: '1.2.3',
        readInput: () => input,
        print: (line) => out.push(line),
        printError: (line) => err.push(line),
    });

    return { code, out, err };
}

describe('idna command', () => {
    it('chooses the direction from the first domain', () => {
        assert.deepEqual(run(['пример.рф', 'テスト.example']).out, ['xn--e1afmkfd.xn--p1ai', 'xn--zckzah.example']);
        assert.deepEqual(run(['xn--e1afmkfd.xn--p1ai', 'テスト.example']).out, ['пример.рф', 'テスト.example']);
        assert.deepEqual(run(['www.XN--ZCKZAH.example']).out, ['www.テスト.example']);
    });

    it('converts in the requested direction', () => {
        assert.deepEqual(run(['-e', 'xn--zckzah.example']).out, ['xn--zckzah.example']);
        assert.deepEqual(run(['--decode', 'example.com']).out, ['example.com']);
        assert.equal(run(['-e', '-d', 'example.com']).code, 2);
    });

    it('applies the UTS #46 mapping unless strict', () => {
        assert.deepEqual(run(['Königsgäßchen.de']).out, ['xn--knigsgchen-b4a3dun.de']);

        const strict = run(['--strict', 'Königsgäßchen.de']);

        assert.equal(strict.code, 1);
        assert.deepEqual(strict.out, []);
        assert.match(strict.err[0], /^idna: could not encode "Königsgäßchen.de": Codepoint U\+004B /);
    });

    it('reads domains from standard input', () => {
        assert.deepEqual(run([], 'пример.рф\n\n  テスト.example \r\n').out, ['xn--e1afmkfd.xn--p1ai', 'xn--zckzah.example']);
        assert.deepEqual(run([], ''), { code: 0, out: [], err: [] });
        assert.equal(run([]).code, 2);
    });

    it('continues after a failure and reports it in the exit code', () => {
        const result = run(['a.example', 'a..example', 'b.example']);

        assert.equal(result.code, 1);
        assert.deepEqual(result.out, ['a.example', 'b.example']);
        assert.equal(result.err.length, 1);
    });

    it('prints version and help', () => {
        assert.deepEqual(run(['--version']).out, [`idna 1.2.3 (Unicode ${unicodeVersion})`]);
        assert.match(run(['--help']).out[0], /^Usage: idna /);
        assert.equal(run(['--nope']).code, 2);
    });
});

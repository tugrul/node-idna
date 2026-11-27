#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { main } from '../dist/esm/cli.js';

const { version } = createRequire(import.meta.url)('../package.json');

process.exitCode = main(process.argv.slice(2), {
    version,
    readInput: () => (process.stdin.isTTY ? undefined : readFileSync(0, 'utf8')),
    print: (line) => console.log(line),
    printError: (line) => console.error(line),
});

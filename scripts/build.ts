/** Compiles src into dist/esm and dist/cjs. */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const tsc = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));

rmSync(`${root}dist`, { recursive: true, force: true });

for (const format of ['esm', 'cjs']) {
    execFileSync(process.execPath, [tsc, '-p', `tsconfig.${format}.json`], { cwd: root, stdio: 'inherit' });
}

// The package is "type": "module", so the CommonJS build has to say what it is.
writeFileSync(`${root}dist/cjs/package.json`, '{ "type": "commonjs" }\n');

// The compiler rewrites "./file.ts" imports in the JavaScript it emits, but
// not in declarations. Older TypeScript versions do not accept them there.
for (const name of readdirSync(`${root}dist`, { recursive: true, encoding: 'utf8' })) {
    if (name.endsWith('.d.ts')) {
        const declaration = readFileSync(`${root}dist/${name}`, 'utf8');

        writeFileSync(`${root}dist/${name}`, declaration.replace(/( from '\.[^']*)\.ts';/g, "$1.js';"));
    }
}

import { parseArgs } from 'node:util';

import { decode, encode } from './core.ts';
import { unicodeVersion } from './data/idna.ts';
import { IDNAError } from './errors.ts';

/** What the command line tool needs from its surroundings. */
export interface CliEnvironment {
    /** Version of this package. */
    version: string;
    /** Returns all of standard input, or `undefined` when it is a terminal. */
    readInput(): string | undefined;
    print(line: string): void;
    printError(line: string): void;
}

const USAGE = `Usage: idna [options] [domain ...]

Converts domain names between their Unicode and ASCII (xn--) forms.

Without -e or -d the direction follows the first domain: decode if it has an
xn-- label, encode otherwise. Domains are read from standard input, one per
line, when none are given as arguments.

Options:
  -e, --encode   convert to the ASCII form
  -d, --decode   convert to the Unicode form
      --strict   apply IDNA 2008 as it is, without the UTS #46 mapping
      --version  print the version
  -h, --help     print this help`;

/**
 * Runs the `idna` command with the given arguments.
 *
 * @returns The exit code: 0 on success, 1 when a domain could not be converted, 2 on wrong usage.
 */
export function main(argv: string[], env: CliEnvironment): number {
    const usageError = (message: string) => {
        env.printError(`idna: ${message}\n\n${USAGE}`);

        return 2;
    };
    let args;

    try {
        args = parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                encode: { type: 'boolean', short: 'e' },
                decode: { type: 'boolean', short: 'd' },
                strict: { type: 'boolean' },
                version: { type: 'boolean' },
                help: { type: 'boolean', short: 'h' },
            },
        });
    } catch (error) {
        return usageError((error as Error).message);
    }

    const { values } = args;
    let domains = args.positionals;

    if (values.help) {
        env.print(USAGE);

        return 0;
    }

    if (values.version) {
        env.print(`idna ${env.version} (Unicode ${unicodeVersion})`);

        return 0;
    }

    if (values.encode && values.decode) {
        return usageError('--encode and --decode cannot be used together');
    }

    if (!domains.length) {
        const input = env.readInput();

        if (input === undefined) {
            return usageError('a domain argument is required when standard input is a terminal');
        }

        domains = input.split('\n').map((line) => line.trim()).filter(Boolean);
    }

    const first = domains[0] ?? '';
    const decoding = values.decode || (!values.encode && /(^|[.\u3002\uff0e\uff61])xn--/i.test(first));
    const convert = decoding ? decode : encode;
    let failed = false;

    for (const domain of domains) {
        try {
            env.print(convert(domain, { uts46: !values.strict }));
        } catch (error) {
            if (!(error instanceof IDNAError)) {
                throw error;
            }

            const action = decoding ? 'decode' : 'encode';

            env.printError(`idna: could not ${action} ${JSON.stringify(domain)}: ${error.message}`);
            failed = true;
        }
    }

    return failed ? 1 : 0;
}

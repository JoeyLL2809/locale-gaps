#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { check } from './index.js';

const HELP = `Usage: locale-gaps <folder> [options]

Options:
  -b, --base <locale>  Locale to compare against (default: en)
      --json           Print the result as JSON
      --allow-extra    Do not fail on keys the base locale lacks
  -h, --help           Show this help

Exit codes: 0 = no problems, 1 = problems found, 2 = could not run`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      base: { type: 'string', short: 'b', default: 'en' },
      json: { type: 'boolean' },
      'allow-extra': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(HELP);
  } else {
    if (positionals.length !== 1) throw new Error(`Give exactly one folder.\n\n${HELP}`);
    const result = check(positionals[0], values.base);
    let total = 0;
    for (const [locale, all] of Object.entries(result.locales)) {
      const issues = values['allow-extra'] ? all.filter((i) => i.type !== 'extra') : all;
      result.locales[locale] = issues;
      total += issues.length;
      if (values.json) continue;
      console.log(issues.length ? `${locale}: ${issues.length} problem(s)` : `${locale}: ok`);
      for (const i of issues) console.log(`  ${i.type.padEnd(12)}${i.key}${i.detail ? `  (${i.detail})` : ''}`);
    }
    if (values.json) console.log(JSON.stringify(result, null, 2));
    process.exitCode = total ? 1 : 0;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}

# locale-gaps

Find missing, empty and broken translations in JSON locale files. No dependencies.
I started this project because my football news site, Kickwire, is published in six languages, and I want an easy way to spot missing translations.

## Use

Needs Node.js 20 or newer. From this folder:

```sh
node src/cli.js path/to/locales --base en
```

It reads one file per language (`en.json`, `no.json`) or one folder per language (`en/common.json`, `no/common.json`).

Try it on the example files with `npm run example`:

```
no: 2 problem(s)
  empty       nav.scores
  placeholder greeting  (expected name, found navn)
pl: 1 problem(s)
  missing     goals_many
```

## What it checks

| Problem | Meaning |
| --- | --- |
| `missing` | The base locale has the key, this one does not |
| `empty` | The key is there without any text |
| `placeholder` | Variables such as `{name}`, `{{name}}` or `%s` differ |
| `extra` | The base locale does not have this key |

i18next plural keys (`goals_one`, `goals_other`) are checked against the plural forms each language uses. Placeholders inside those keys are not compared.

It does not judge whether a translation is correct.

## Options

- `--base <locale>`: locale to compare against (default `en`)
- `--json`: print JSON
- `--allow-extra`: ignore extra keys

The exit code is 0 when all is well, 1 when problems are found and 2 when it could not run, so it can stop a build in CI.

## Contributing

Issues and pull requests are welcome. Run `npm test` before sending one.

## License

MIT

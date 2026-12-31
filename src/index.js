import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const PLURAL = /^(.+)_(zero|one|two|few|many|other)$/;

/** Turn nested JSON into a Map of "a.b.c" -> value. */
export function flatten(value, prefix = '', out = new Map()) {
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    out.set(prefix, value);
  }
  return out;
}

/** Names of the variables in a message: {name}, {{name}}, %s and %d. */
export function placeholders(text) {
  const found = new Set();
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      if (depth === 0) {
        const match = /^\{\{?\s*([\w.]+)\s*[,}]/.exec(text.slice(i));
        if (match) found.add(match[1]);
      }
      depth++;
    } else if (text[i] === '}') {
      depth = Math.max(0, depth - 1);
    }
  }
  for (const match of text.matchAll(/%[sd](?![\p{L}])/gu)) found.add(match[0]);
  return [...found].sort();
}

function pluralCategories(locale) {
  try {
    return new Intl.PluralRules(locale.replaceAll('_', '-')).resolvedOptions().pluralCategories;
  } catch {
    return ['one', 'other'];
  }
}

/** Compare one locale with the base locale. Both are flattened Maps. */
export function compare(base, target, locale) {
  const issues = [];
  const plural = (key) => {
    const match = PLURAL.exec(key);
    return match && base.has(`${match[1]}_other`) ? match : null;
  };

  // Languages have different plural forms, so expect the ones this locale uses.
  const expected = new Map();
  for (const [key, value] of base) {
    const match = plural(key);
    if (!match) expected.set(key, value);
    else for (const category of pluralCategories(locale)) {
      const name = `${match[1]}_${category}`;
      expected.set(name, base.get(name) ?? base.get(`${match[1]}_other`));
    }
  }

  for (const [key, source] of expected) {
    if (!target.has(key)) {
      issues.push({ type: 'missing', key });
      continue;
    }
    const text = target.get(key);
    if (text === null || (typeof text === 'string' && !text.trim())) {
      if (typeof source === 'string' && source.trim()) issues.push({ type: 'empty', key });
      continue;
    }
    // Plural forms may leave the number out ("one match"), so skip those.
    if (typeof source === 'string' && typeof text === 'string' && !plural(key)) {
      const want = placeholders(source).join(', ');
      const got = placeholders(text).join(', ');
      if (want !== got) {
        issues.push({ type: 'placeholder', key, detail: `expected ${want || 'none'}, found ${got || 'none'}` });
      }
    }
  }
  for (const key of target.keys()) {
    if (!expected.has(key) && !plural(key)) issues.push({ type: 'extra', key });
  }
  return issues;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`Could not read ${file}: ${error.message}`);
  }
}

function readFolder(dir, prefix = '', out = new Map()) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) readFolder(path, `${prefix}${entry.name}/`, out);
    else if (entry.name.endsWith('.json')) {
      for (const [k, v] of flatten(readJson(path))) out.set(`${prefix}${basename(entry.name, '.json')}:${k}`, v);
    }
  }
  return out;
}

/** Load en.json, no.json ... or en/common.json, no/common.json ... */
export function loadLocales(dir) {
  const locales = new Map();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      locales.set(entry.name, readFolder(path));
    } else if (entry.name.endsWith('.json')) {
      locales.set(basename(entry.name, '.json'), flatten(readJson(path)));
    }
  }
  return locales;
}

/** Check a whole folder. Returns { base, locales: { no: [issues] } }. */
export function check(dir, base = 'en') {
  const locales = loadLocales(dir);
  if (!locales.has(base)) {
    throw new Error(`Base locale "${base}" not found in ${dir}. Found: ${[...locales.keys()].join(', ') || 'none'}`);
  }
  const result = {};
  for (const name of [...locales.keys()].sort()) {
    if (name !== base) result[name] = compare(locales.get(base), locales.get(name), name);
  }
  if (!Object.keys(result).length) throw new Error(`Only "${base}" was found in ${dir}, so there is nothing to compare.`);
  return { base, locales: result };
}

// Every file must carry the same version, or old and new files can mix. Run: node worker/test-version.mjs
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const V = read('sw.js').match(/VERSION = '([^']+)'/)[1], bad = [];
for (const [f, text] of [['account.js', `APP_VERSION = '${V}'`], ['manifest.json', `"version": "${V}"`], ['runtime-config.js', `version === '${V}'`], ['index.html', `data-version="${V}"`]]) if (!read(f).includes(text)) bad.push(f);
for (const f of ['index.html', 'privacy.html', 'terms.html']) for (const [, name, v] of read(f).matchAll(/(?:src|href)="([\w-]+\.(?:css|js))(?:\?v=([^"]*))?"/g)) if (v !== V) bad.push(`${f}: ${name}`);
if (bad.length) { console.error('Version is not ' + V + ' in: ' + bad.join(', ')); process.exit(1); }
console.log('ok  all files are version ' + V);

// scripts/leak-check.js — fails if any QC_PWD_* value appears in a git-tracked file.
// Usage: node scripts/leak-check.js
// Prints only file names and env var names, never the values.
'use strict';
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');

const secrets = Object.entries(process.env).filter(([k, v]) => k.startsWith('QC_PWD_') && v && v.length >= 4);
if (secrets.length === 0) {
  console.error('No QC_PWD_* env vars set: nothing to check.');
  process.exit(2);
}
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf-8' }).split('\0').filter(Boolean);
let hits = 0;
for (const f of files) {
  let text;
  try {
    text = readFileSync(f, 'utf-8');
  } catch {
    continue;
  }
  for (const [name, value] of secrets) {
    if (text.includes(value)) {
      console.log(`LEAK: ${name} found in ${f}`);
      hits += 1;
    }
  }
}
console.log(`Checked ${files.length} tracked files against ${secrets.length} password env vars: ${hits} leak(s).`);
process.exit(hits ? 1 : 0);

// scripts/tc-map-add.js: adds test cases to tc-map.json.
// Usage: node scripts/tc-map-add.js <cases.json>
// <cases.json> is an array of { "id": <ADO id>, "title": "<exact ADO title>" }.
// An id already in tc-map.json is skipped. Run `npm run meta` afterwards to check the titles.
const fs = require('node:fs');
const path = require('node:path');

const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/tc-map-add.js <cases.json>');
  process.exit(1);
}

const mapPath = path.join(__dirname, '..', 'tc-map.json');
const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
const cases = JSON.parse(fs.readFileSync(input, 'utf8'));

let added = 0;
for (const { id, title } of cases) {
  if (!Number.isInteger(id) || typeof title !== 'string' || title.trim() === '') {
    console.error(`Skipped a bad entry: ${JSON.stringify({ id, title })}`);
    continue;
  }
  if (map.testCases.some((entry) => entry.id === id)) {
    console.log(`Already mapped: ${id}`);
    continue;
  }
  map.testCases.push({ id, title });
  added++;
}

fs.writeFileSync(mapPath, JSON.stringify(map, null, 2) + '\n');
console.log(`Added ${added}; tc-map now has ${map.testCases.length} cases.`);

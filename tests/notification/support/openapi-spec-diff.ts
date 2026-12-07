// tests/notification/support/openapi-spec-diff.ts (te-st-07 #07-09): on a drift mismatch, names what changed
// instead of just that something changed. Line-based, not a full YAML parse (no YAML parser is pinned in
// this workspace) — it reads top-level `paths:` keys and `components.schemas` names by indentation, the
// same way for both documents, which is good enough to point an investigation at the right operation or
// type. It is never asked to widen a schema; it only reports names for the failure attachment.
function topLevelKeys(lines: string[], headerLine: string, itemIndent: number): Set<string> {
  const names = new Set<string>();
  let inSection = false;
  for (const line of lines) {
    if (line.trim() === '') continue;
    const indent = line.length - line.trimStart().length;
    if (!inSection) {
      if (indent === 0 && line.trim() === headerLine) inSection = true;
      continue;
    }
    if (indent === 0) break; // left the section at the next top-level key
    if (indent === itemIndent) {
      const match = /^\s*(\S.*):\s*$/.exec(line);
      if (match) names.add(match[1]);
    }
  }
  return names;
}

export function listPathKeys(normalized: string): Set<string> {
  return topLevelKeys(normalized.split(/\r?\n/), 'paths:', 2);
}

export function listSchemaNames(normalized: string): Set<string> {
  const lines = normalized.split(/\r?\n/);
  const names = new Set<string>();
  let inComponents = false;
  let inSchemas = false;
  for (const line of lines) {
    if (line.trim() === '') continue;
    const indent = line.length - line.trimStart().length;
    if (!inComponents) {
      if (indent === 0 && line.trim() === 'components:') inComponents = true;
      continue;
    }
    if (indent === 0) break;
    if (!inSchemas) {
      if (indent === 2 && line.trim() === 'schemas:') inSchemas = true;
      continue;
    }
    if (indent <= 2) {
      inSchemas = false; // a components.* sibling of schemas; keep scanning components for a later schemas: block
      continue;
    }
    if (indent === 4) {
      const match = /^\s*(\S.*):\s*$/.exec(line);
      if (match) names.add(match[1]);
    }
  }
  return names;
}

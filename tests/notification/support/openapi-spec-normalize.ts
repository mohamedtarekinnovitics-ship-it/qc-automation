// tests/notification/support/openapi-spec-normalize.ts (te-st-07)
// Normalises the raw admin-v1.yaml text before hashing, so the committed snapshot's hash and a freshly
// fetched copy's hash agree even though the `servers:` block differs per console host (design §3, §6.5).
// Used by both the committed `.sha256` (computed once, by hand, from this same logic) and the drift
// check (tests/notification/_checks/admin-v1-contract-drift.check.spec.ts), so they never drift from each other.
import { createHash } from 'node:crypto';

// Drops the top-level `servers:` block: the key line, its indented list items, and the blank line that
// follows, stopping at the next top-level (non-indented, non-blank) line. The fetched document uses CRLF
// line endings, so `\r?\n` is matched throughout rather than assuming either convention.
export function normalizeSpec(raw: string): string {
  return raw.replace(/^servers:\r?\n(?:[ \t].*\r?\n|\r?\n)+/m, '');
}

export function hashSpec(raw: string): string {
  return createHash('sha256').update(normalizeSpec(raw)).digest('hex');
}

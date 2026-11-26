// src/shared/data/synthetic.ts: te-st-02's one gateway to synthetic data (rule 02-bogus) and to
// the qc-{runId} natural-key marker (rule 02-02). Builders reach faker and the qc key/name helpers
// only through this file, never by importing @faker-js/faker directly.
import { Faker, ar, en } from '@faker-js/faker';

// Lowercase base36 chars only (Math.random().toString(36) never emits uppercase), concatenated
// across calls so a short Math.random() draw can never leave the result short of `length`.
function randomBase36(length: number): string {
  let out = '';
  while (out.length < length) {
    out += Math.random().toString(36).slice(2);
  }
  return out.slice(0, length);
}

// te-st-02 rule 02-02: the run-unique natural-key marker, dot form for values that must be a
// machine key (e.g. an SMS template key) rather than a free-text name. Matches
// /^qc\.[a-z0-9]{5}\.[a-z0-9]{8}$/ as long as runId is the 5-char id runMeta() stamps.
export function qcKey(runId: string): string {
  return `qc.${runId}.${randomBase36(8)}`;
}

// Same marker, hyphen form, for a free-text display name followed by a human label.
export function qcName(runId: string, label: string): string {
  return `qc-${runId}-${randomBase36(8)} ${label}`;
}

// te-st-02 rule 02-07/02-bogus: one faker instance per worker, seeded from the run's recorded
// seed plus the worker's parallel index, so a failed run's data can be replayed deterministically.
// English is primary (structure/format), Arabic merged in for rule 02-bogus's AR/EN name data.
export function syntheticFor(seed: number, workerIndex: number): Faker {
  const faker = new Faker({ locale: [en, ar] });
  faker.seed(seed + workerIndex);
  return faker;
}

// Exported for tests only, so the key-format assertion doesn't duplicate the regex by hand.
export const QC_KEY_FORMAT = /^qc\.[a-z0-9]{5}\.[a-z0-9]{8}$/;

// tests/unit/synthetic.spec.ts: te-st-02's synthetic data helpers — qc key/name uniqueness and
// format (rule 02-02), and faker replay determinism (rule 02-07): same seed + worker index must
// give the same sequence, so a failed run's data can be reproduced.
import { test, expect } from '@playwright/test';
import { QC_KEY_FORMAT, qcKey, qcName, syntheticFor } from '../../src/shared/data/synthetic';

const RUN_ID = 'r7f3a';

test('[local] synthetic: 10000 qcKeys are unique and all match the key format', () => {
  const keys = Array.from({ length: 10_000 }, () => qcKey(RUN_ID));

  for (const key of keys) {
    expect(key).toMatch(QC_KEY_FORMAT);
  }
  expect(new Set(keys).size).toBe(keys.length);
});

test('[local] synthetic: qcName starts with qc-{runId}- and is at most 40 chars for a 10-char label', () => {
  const label = 'x'.repeat(10);
  const name = qcName(RUN_ID, label);

  expect(name.startsWith(`qc-${RUN_ID}-`)).toBe(true);
  expect(name.endsWith(` ${label}`)).toBe(true);
  expect(name.length).toBeLessThanOrEqual(40);
});

test('[local] synthetic: the same seed and worker give the same faker sequence', () => {
  const first = syntheticFor(42, 3);
  const second = syntheticFor(42, 3);

  const drawFrom = (faker: ReturnType<typeof syntheticFor>) => [
    faker.person.fullName(),
    faker.string.uuid(),
    faker.number.int({ min: 0, max: 1_000_000 }),
  ];

  expect(drawFrom(first)).toEqual(drawFrom(second));
});

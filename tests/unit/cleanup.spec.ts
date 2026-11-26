// tests/unit/cleanup.spec.ts: te-st-02 rule 02-06's layer-one teardown — reverse creation order,
// and a failure in one action is annotated rather than thrown, so the remaining actions still run
// and a cleanup bug never masks the test's own result.
import { test, expect, type TestInfo } from '@playwright/test';
import { CleanupRegistry } from '../../src/shared/fixtures/cleanup';

function fakeTestInfo(): TestInfo {
  return { annotations: [] } as unknown as TestInfo;
}

test('[local] cleanup: actions run in reverse order', async () => {
  const registry = new CleanupRegistry();
  const order: string[] = [];

  registry.add('first', async () => {
    order.push('first');
  });
  registry.add('second', async () => {
    order.push('second');
  });
  registry.add('third', async () => {
    order.push('third');
  });

  await registry.runAll(fakeTestInfo());

  expect(order).toEqual(['third', 'second', 'first']);
});

test('[local] cleanup: a failing action is annotated, does not throw, and later actions still run', async () => {
  const registry = new CleanupRegistry();
  const testInfo = fakeTestInfo();
  const ran: string[] = [];

  registry.add('older', async () => {
    ran.push('older');
  });
  registry.add('broken', async () => {
    throw new Error('retire refused: template is draft-only');
  });

  await expect(registry.runAll(testInfo)).resolves.toBeUndefined();

  expect(ran).toEqual(['older']);
  expect(testInfo.annotations).toEqual([
    { type: 'cleanup-failed', description: 'broken: retire refused: template is draft-only' },
  ]);
});

test('[local] cleanup: a failing action\'s annotation message is capped at 300 chars', async () => {
  const registry = new CleanupRegistry();
  const testInfo = fakeTestInfo();

  registry.add('long', async () => {
    throw new Error('x'.repeat(1000));
  });

  await registry.runAll(testInfo);

  expect(testInfo.annotations).toHaveLength(1);
  const [annotation] = testInfo.annotations;
  expect(annotation.type).toBe('cleanup-failed');
  expect(annotation.description).toBeDefined();
  expect(annotation.description!.length).toBe(300);
  expect(annotation.description!.startsWith('long: xxx')).toBe(true);
});

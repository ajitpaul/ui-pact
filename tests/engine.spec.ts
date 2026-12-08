import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { verifyContract, type Adapter } from '../src/engine';
const contract = () => JSON.parse(readFileSync(new URL('../contracts/checkout.select.json', import.meta.url), 'utf8'));
function fake(regression = false, broken = false) {
  let closed = 0;
  const adapter: Adapter = {
    async start() {
      const events: string[] = [];
      return {
        async open() { if (broken) throw new Error('fixture unavailable'); },
        async press(key) { if (key === 'Enter' || regression) events.push('Premium'); },
        async events() { return [...events]; },
        async close() { closed++; }
      };
    }
  };
  return { adapter, closed: () => closed };
}
for (const [status, regression, broken] of [['pass', false, false], ['fail', true, false], ['error', false, true]] as const) {
  test('engine reports ' + status + ' and closes session', async () => {
    const f = fake(regression, broken);
    expect((await verifyContract(contract(), f.adapter))[0].status).toBe(status);
    expect(f.closed()).toBe(1);
  });
}
test('invalid contract never starts adapter', async () => {
  let starts = 0;
  const adapter: Adapter = { async start() { starts++; throw new Error('unexpected'); } };
  await expect(verifyContract({}, adapter)).rejects.toThrow('unsupported version');
  expect(starts).toBe(0);
});

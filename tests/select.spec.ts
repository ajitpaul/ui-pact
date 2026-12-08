import { test, expect } from '@playwright/test';
import { verify, type Contract } from '../src/verify';
import { readFileSync } from 'node:fs';
const contract = JSON.parse(readFileSync(new URL('../contracts/checkout.select.json', import.meta.url), 'utf8')) as Contract;
test('baseline satisfies consumer contract', async ({ page }) => {
  expect(await verify(page, contract, 'baseline')).toEqual([{ scenario: contract.scenarios[0].name, status: 'pass', detail: undefined }]);
});
test('candidate exposes a behavioural regression', async ({ page }) => {
  const [result] = await verify(page, contract, 'candidate');
  expect(result.status).toBe('fail');
  expect(result.detail).toBe('Expected []; received ["Premium"]');
});

import { test, expect } from '@playwright/test';
import { verify, type Contract } from '../src/verify';
import raw from '../contracts/checkout.select.json';
const contract = raw as Contract;
test('baseline satisfies consumer contract', async ({ page }) => {
  expect(await verify(page, contract, 'baseline')).toEqual([{ scenario: contract.scenarios[0].name, status: 'pass', detail: undefined }]);
});
test('candidate exposes a behavioural regression', async ({ page }) => {
  const [result] = await verify(page, contract, 'candidate');
  expect(result.status).toBe('fail');
  expect(result.detail).toBe('Expected []; received ["Premium"]');
});

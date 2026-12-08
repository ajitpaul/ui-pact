import { test, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const cli = (...args: string[]) => run(process.execPath, ['--import','tsx','src/cli.ts',...args]);
test('CLI validates directory', async () => {
  const {stdout} = await cli('validate','contracts','--json');
  expect(JSON.parse(stdout)).toHaveLength(2);
});
test('CLI rejects legacy schema with exit 2', async () => {
  await expect(cli('validate','contracts/checkout.select.json')).rejects.toMatchObject({code:2});
});
test('CLI verifies and compares provider', async ({baseURL}) => {
  const {stdout} = await cli('verify','contracts/select.v2.json','--url',baseURL!,'--json');
  expect(JSON.parse(stdout)[0].results[0].status).toBe('pass');
  await expect(cli('compare','contracts/select.v2.json','--baseline',baseURL!,'--candidate',baseURL!,'--json')).rejects.toMatchObject({code:1,stdout:expect.stringContaining('regression')});
});

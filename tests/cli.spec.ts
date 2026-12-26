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

test('CLI retains JSON shape and adds actionable comparison diagnostics', async ({baseURL}) => {
  try {
    await cli('compare','contracts/select.v2.json','--baseline',baseURL!,'--candidate',baseURL!,'--baseline-id','released','--candidate-id','proposed','--json');
    throw new Error('expected regression');
  } catch (error) {
    const failure = error as {code:number;stdout:string};
    expect(failure.code).toBe(1);
    const [report] = JSON.parse(failure.stdout);
    expect(report).toMatchObject({provider:'example-ui',baselineProvider:{id:'released',mode:'baseline'},candidateProvider:{id:'proposed',mode:'candidate'}});
    expect(report.results[0].candidate).toMatchObject({code:'assertion_mismatch',step:3,expected:[],actual:['Premium']});
  }
});
test('text output is opt-in and does not change validation exit code', async () => {
  const {stdout}=await cli('validate','contracts','--text');
  expect(stdout).toContain('VALID');
  await expect(cli('validate','contracts','--text','--json')).rejects.toMatchObject({code:2});
});
test('CLI rejects credentials and non-root fixture URL', async () => {
  for(const url of ['https://user:pass@example.invalid/','http://example.invalid/fixture','http://example.invalid/?x=1']) {
    await expect(cli('verify','contracts/select.v2.json','--url',url)).rejects.toMatchObject({code:2,stderr:expect.stringContaining('Expected HTTP(S) provider origin')});
  }
});

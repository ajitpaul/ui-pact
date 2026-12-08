import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { verifyPortable, parsePortable } from '../src/portable';
import { portableBrowser } from '../src/portable-browser';
const load = (name: string) => JSON.parse(readFileSync(new URL('../contracts/' + name + '.v2.json', import.meta.url), 'utf8'));
for (const [component, version, expected] of [['select','baseline','pass'],['select','candidate','fail'],['toggle','baseline','pass']] as const) {
  test(component + ' ' + version, async ({ browser, baseURL }) => {
    expect((await verifyPortable(load(component), portableBrowser(browser, baseURL!, version)))[0].status).toBe(expected);
  });
}
test('rejects unknown operation', () => {
  const c = load('toggle');
  c.scenarios[0].steps[0].action = 'eval';
  expect(() => parsePortable(c)).toThrow('Invalid v2 contract');
});

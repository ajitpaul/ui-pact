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

test('eventually observes delayed events and stable detects delayed changes', async () => {
  for (const mode of ['eventually', 'stable'] as const) {
    const c = load('toggle');
    c.scenarios = [{ name: mode, inputs: {}, steps: [{ assert: 'events', target: 'change', equals: mode === 'eventually' ? ['on'] : [], timing: { mode, timeoutMs: 200 } }] }];
    let reads = 0;
    const result = await verifyPortable(c, { async start() { return {
      async click() {}, async press() {}, async events() { return ++reads >= 2 ? ['on'] : []; }, async close() {}
    }; } });
    expect(result[0].status).toBe(mode === 'eventually' ? 'pass' : 'fail');
  }
});
test('timed assertion rejects excessive timeout', () => {
  const c = load('toggle');
  const step = c.scenarios[0].steps.find((s: { assert?: string }) => s.assert === 'events');
  step.timing = { mode: 'stable', timeoutMs: 5001 };
  expect(() => parsePortable(c)).toThrow('Invalid v2 contract');
});
test('eventually times out and stable accepts unchanged log', async () => {
  for (const mode of ['eventually', 'stable'] as const) {
    const c = load('toggle');
    c.scenarios = [{ name: mode, inputs: {}, steps: [{ assert: 'events', target: 'change', equals: mode === 'eventually' ? ['on'] : [], timing: { mode, timeoutMs: 30 } }] }];
    const result = await verifyPortable(c, { async start() { return {
      async click() {}, async press() {}, async events() { return []; }, async close() {}
    }; } });
    expect(result[0].status).toBe(mode === 'eventually' ? 'fail' : 'pass');
  }
});

test('structured event payloads compare object keys independently of order', async () => {
  const c = load('toggle');
  c.scenarios = [{ name: 'structured', inputs: {}, steps: [{ assert: 'events', target: 'change', equals: [{ value: 'Premium', metadata: { confirmed: true, ids: [1, null] } }] }] }];
  for (const changed of [false, true]) {
    const result = await verifyPortable(c, { async start() { return {
      async click() {}, async press() {}, async events() { return [{ metadata: { ids: [1, null], confirmed: !changed }, value: 'Premium' }]; }, async close() {}
    }; } });
    expect(result[0].status).toBe(changed ? 'fail' : 'pass');
  }
});
test('structured event arrays preserve order and primitive types', async () => {
  const c = load('toggle');
  c.scenarios = [{ name: 'ordered', inputs: {}, steps: [{ assert: 'events', target: 'change', equals: [1, '1'] }] }];
  const result = await verifyPortable(c, { async start() { return {
    async click() {}, async press() {}, async events() { return ['1', 1]; }, async close() {}
  }; } });
  expect(result[0].status).toBe('fail');
});

test('browser adapter verifies structured toggle payloads', async ({ browser, baseURL }) => {
  const c = load('toggle');
  c.scenarios = [{ name: 'structured browser event', inputs: { checked: false, structured: true }, steps: [
    { action: 'click', target: 'control' },
    { assert: 'events', target: 'change', equals: [{ metadata: { source: 'click' }, checked: true }] }
  ] }];
  const adapter = portableBrowser(browser, baseURL!, 'baseline');
  expect((await verifyPortable(c, adapter))[0].status).toBe('pass');
  c.scenarios[0].steps[1].equals[0].checked = false;
  expect((await verifyPortable(c, adapter))[0].status).toBe('fail');
});

test('assertion diagnostics preserve step, channel, expected and actual JSON', async () => {
  const c = load('select');
  const results = await verifyPortable(c, { async start() { return {
    async click() {}, async press() {}, async events() { return ['Premium']; }, async close() {}
  }; } });
  expect(results[0]).toMatchObject({status:'fail',code:'assertion_mismatch',step:3,target:'change',expected:[],actual:['Premium']});
});

test('scenario deadline interrupts a stalled event read and closes session', async () => {
  const c = load('select');
  let closed = 0;
  const results = await verifyPortable(c,{ async start() { return {
    async click() {}, async press() {}, events() { return new Promise(() => {}); }, async close() { closed++; }
  }; } }, {scenarioTimeoutMs:40});
  expect(results[0]).toMatchObject({status:'error',code:'timeout',step:3,target:'change'});
  expect(closed).toBe(1);
});

test('late adapter start is cleaned up after cancellation', async () => {
  const c = load('toggle');
  let resolveStart!: (session: import('../src/portable').PortableSession) => void;
  let closed = 0;
  const results = await verifyPortable(c, { start() { return new Promise(resolve => { resolveStart = resolve; }); } }, {scenarioTimeoutMs:20});
  expect(results[0]).toMatchObject({status:'error',code:'timeout'});
  resolveStart({async click(){},async press(){},async events(){return [];},async close(){closed++;}});
  await expect.poll(()=>closed).toBe(1);
});

test('expired run deadline prevents new scenarios from starting', async () => {
  const controller = new AbortController();
  controller.abort();
  let started = 0;
  const results = await verifyPortable(load('toggle'), { async start() { started++; throw new Error('unexpected'); } }, {signal:controller.signal});
  expect(results[0]).toMatchObject({status:'error',code:'timeout'});
  expect(started).toBe(0);
});

test('deeply nested contracts are rejected before schema evaluation', () => {
  const c = load('toggle');
  let value: unknown = true;
  for(let i=0;i<40;i++) value = {nested:value};
  c.scenarios[0].inputs = value;
  expect(()=>parsePortable(c)).toThrow('complexity limit');
});

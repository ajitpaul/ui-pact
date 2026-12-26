import type { Browser } from '@playwright/test';
import type { PortableAdapter, JsonValue, PortableContract } from './portable';
import { assertJsonBudget, MAX_EVENT_BYTES, MAX_INPUT_QUERY_BYTES } from './limits';

export type ProviderConfig = Record<string, { controls: Record<string, string>; events: Record<string, string> }>;
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const validName = (value: string) => value.length > 0 && value.length <= 128 && value.trim() === value && !/[\x00-\x1f\x7f]/.test(value);
export function parseProviderConfig(raw: unknown): ProviderConfig {
  assertJsonBudget(raw);
  if (!isRecord(raw) || !Object.keys(raw).length || Object.keys(raw).length > 100) throw new Error('Invalid provider configuration');
  for (const [component, entry] of Object.entries(raw)) {
    if (!validName(component) || !isRecord(entry) || Object.keys(entry).length !== 2 || !Object.hasOwn(entry, 'controls') || !Object.hasOwn(entry, 'events')) throw new Error('Invalid component mapping: ' + component);
    for (const map of [entry.controls, entry.events]) {
      if (!isRecord(map) || !Object.keys(map).length || Object.keys(map).length > 100 ||
        !Object.entries(map).every(([name, value]) => validName(name) && typeof value === 'string' && validName(value))) throw new Error('Invalid target mapping: ' + component);
    }
  }
  return raw as ProviderConfig;
}

export function providerURL(value: string | undefined): string {
  if (!value) throw new Error('Provider URL required');
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Expected HTTP(S) provider origin without credentials, path, query or fragment');
  return url.origin + '/';
}

function fixtureQuery(component: string, version: string, inputs: Record<string, unknown>) {
  const query = new URLSearchParams({ component, version, inputs: JSON.stringify(inputs) });
  if (Buffer.byteLength(query.toString()) > MAX_INPUT_QUERY_BYTES) throw new Error('Fixture inputs exceed encoded URL budget');
  return query;
}

export function validateContractTargets(contract: PortableContract, config?: ProviderConfig) {
  const component = contract.component;
  if (config ? !Object.hasOwn(config, component) : component !== 'Select' && component !== 'Toggle') throw new Error('Unknown component: ' + component);
  for (const scenario of contract.scenarios) {
    fixtureQuery(component, 'candidate', scenario.inputs);
    for (const step of scenario.steps) {
      const events = 'assert' in step;
      const map = config && (events ? config[component].events : config[component].controls);
      if (map ? !Object.hasOwn(map, step.target) : step.target !== (events ? 'change' : 'control')) throw new Error('Unknown ' + (events ? 'event channel' : 'control') + ': ' + component + '.' + step.target);
    }
  }
}

export function portableBrowser(browser: Browser, baseURL: string, version: 'baseline' | 'candidate', config?: ProviderConfig): PortableAdapter {
  const base = providerURL(baseURL);
  const origin = new URL(base).origin;
  return {
    async start(component, inputs, signal) {
      if (config ? !Object.hasOwn(config, component) : component !== 'Select' && component !== 'Toggle') throw new Error('Unknown component: ' + component);
      const query = fixtureQuery(component, version, inputs);
      signal?.throwIfAborted();
      const context = await browser.newContext({ baseURL: base, serviceWorkers: 'block' });
      let closing: Promise<void> | undefined;
      const close = () => {
        signal?.removeEventListener('abort', abort);
        return closing ??= context.close();
      };
      const abort = () => { void close().catch(() => {}); };
      signal?.addEventListener('abort', abort, { once: true });
      try {
        signal?.throwIfAborted();
        context.setDefaultTimeout(5000);
        context.setDefaultNavigationTimeout(10000);
        // Defence in depth, not a sandbox for running hostile provider code.
        await context.route('**/*', route => {
          const url = new URL(route.request().url());
          return url.origin === origin ? route.continue() : route.abort('blockedbyclient');
        });
        const page = await context.newPage();
        const response = await page.goto('/?' + query);
        const checkOrigin = () => {
          if (new URL(page.url()).origin !== origin) throw new Error('Provider fixture changed origin');
        };
        checkOrigin();
        if (!response?.ok()) throw new Error('Provider fixture returned HTTP ' + (response?.status() ?? 'no response'));
        const control = (target: string) => {
          checkOrigin();
          if (config) {
            const controls = config[component].controls;
            if (!Object.hasOwn(controls, target)) throw new Error('Unknown control: ' + target);
            return page.getByTestId(controls[target]);
          }
          if (target !== 'control') throw new Error('Unknown control: ' + target);
          return component === 'Select' ? page.getByRole('combobox').or(page.getByRole('button')) : page.getByRole('button');
        };
        return {
          async click(target) { await control(target).click(); },
          async press(target, key) { await control(target).press(key); },
          async events(target) {
            checkOrigin();
            const channels = config?.[component].events;
            if (channels ? !Object.hasOwn(channels, target) : target !== 'change') throw new Error('Unknown event channel: ' + target);
            const raw = await page.getByTestId(channels ? channels[target] : 'events').innerText();
            if (Buffer.byteLength(raw) > MAX_EVENT_BYTES) throw new Error('Event log exceeds size limit');
            const value: unknown = JSON.parse(raw);
            assertJsonBudget(value);
            if (!Array.isArray(value)) throw new Error('Invalid event log');
            return value as JsonValue[];
          },
          close
        };
      } catch (error) { await close(); throw error; }
    }
  };
}

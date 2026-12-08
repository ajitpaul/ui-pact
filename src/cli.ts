import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { parsePortable, verifyPortable } from './portable';
import { portableBrowser, type ProviderConfig } from './portable-browser';
import type { Result } from './engine';

async function load(path: string) {
  const paths = path.endsWith('.json') ? [path] : (await readdir(path)).filter(n => n.endsWith('.v2.json')).sort().map(n => join(path, n));
  if (!paths.length) throw new Error('No v2 contracts found');
  return Promise.all(paths.map(async file => ({ file, contract: parsePortable(JSON.parse(await readFile(file, 'utf8'))) })));
}
export function classify(baseline: Result, candidate: Result) {
  if (baseline.status !== 'pass' || candidate.status === 'error') return 'inconclusive';
  return candidate.status === 'fail' ? 'regression' : 'compatible';
}
async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    provider: { type: 'string' }, url: { type: 'string' }, baseline: { type: 'string' }, candidate: { type: 'string' },
    version: { type: 'string', default: 'baseline' }, json: { type: 'boolean', default: false }
  } });
  const [command, path] = positionals;
  if (!path || positionals.length !== 2 || !['validate','verify','compare'].includes(command)) throw new Error('Usage: ui-pact validate|verify|compare <file-or-directory> [--url URL] [--baseline URL --candidate URL] [--version baseline|candidate] [--json]');
  const contracts = await load(path);
  const output = (report: unknown) => console.log(values.json ? JSON.stringify(report, null, 2) : JSON.stringify(report, null, 2));
  if (command === 'validate') {
    output(contracts.map(({file}) => ({file, status:'valid'})));
    return;
  }
  function url(value: string | undefined) {
    if (!value) throw new Error('Provider URL required');
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Expected HTTP(S) URL');
    return u.href;
  }
  const base = url(command === 'compare' ? values.baseline : values.url);
  const candidate = command === 'compare' ? url(values.candidate) : base;
  if (values.version !== 'baseline' && values.version !== 'candidate') throw new Error('Unsupported version');
  const config: ProviderConfig | undefined = values.provider ? JSON.parse(await readFile(values.provider, 'utf8')) : undefined;
  if (values.provider) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid provider configuration');
    for (const entry of Object.values(config)) {
      if (!entry || typeof entry !== 'object') throw new Error('Invalid component mapping');
      for (const map of [entry.controls, entry.events]) {
        if (!map || typeof map !== 'object' || Array.isArray(map) || !Object.values(map).every(v => typeof v === 'string' && v.length > 0)) throw new Error('Invalid target mapping');
      }
    }
  }
  const browser = await chromium.launch();
  try {
    const report = [];
    let exit = 0;
    for (const {file, contract} of contracts) {
      const first = await verifyPortable(contract, portableBrowser(browser, base, command === 'compare' ? 'baseline' : values.version, config));
      if (command === 'verify') {
        report.push({file, consumer:contract.consumer, component:contract.component, results:first});
        for (const r of first) exit = Math.max(exit, r.status === 'error' ? 2 : r.status === 'fail' ? 1 : 0);
      } else {
        const second = await verifyPortable(contract, portableBrowser(browser, candidate, 'candidate', config));
        const results = first.map((baseline,i) => ({scenario:baseline.scenario, baseline, candidate:second[i], status:classify(baseline,second[i])}));
        report.push({file, consumer:contract.consumer, component:contract.component, results});
        for (const r of results) exit = Math.max(exit, r.status === 'inconclusive' ? 2 : r.status === 'regression' ? 1 : 0);
      }
    }
    output(report);
    process.exitCode = exit;
  } finally { await browser.close(); }
}
main().catch(error => { console.error(String(error)); process.exitCode = 2; });

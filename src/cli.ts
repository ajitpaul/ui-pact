import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { parsePortable, verifyPortable, type PortableResult } from './portable';
import { portableBrowser, parseProviderConfig, providerURL, validateContractTargets } from './portable-browser';
import { readBoundedJson, MAX_CONTRACT_FILES, RUN_TIMEOUT_MS, CLEANUP_TIMEOUT_MS, deadline } from './limits';
import { catalogCommand } from './catalog';
import type { Result } from './engine';

async function load(path: string) {
  const info = await stat(path);
  const paths = info.isFile() ? [path] : info.isDirectory()
    ? (await readdir(path, { withFileTypes: true })).filter(n => n.isFile() && n.name.endsWith('.v2.json')).map(n => n.name).sort().map(n => join(path, n))
    : [];
  if (!paths.length) throw new Error('No v2 contracts found');
  if (paths.length > MAX_CONTRACT_FILES) throw new Error('Too many contracts (maximum ' + MAX_CONTRACT_FILES + ')');
  const contracts = [];
  for (const file of paths) contracts.push({ file, contract: parsePortable(await readBoundedJson(file)) });
  return contracts;
}
export function classify(baseline: Result, candidate: Result) {
  if (baseline.status !== 'pass' || candidate.status === 'error') return 'inconclusive';
  return candidate.status === 'fail' ? 'regression' : 'compatible';
}
type ProviderIdentity = { url: string; mode: 'baseline' | 'candidate'; id?: string };
type Report = {file: string; consumer: string; provider: string; component: string; providerTarget?: ProviderIdentity; baselineProvider?: ProviderIdentity; candidateProvider?: ProviderIdentity; results: (PortableResult | {scenario: string;baseline: PortableResult;candidate: PortableResult;status: string})[]};
const plain = (value: string) => JSON.stringify(value);
function printText(report: Report[]) {
  for (const row of report) {
    console.log(plain(row.consumer) + ' / ' + plain(row.component) + ' (' + plain(row.provider) + ')');
    for (const [label, target] of [['provider', row.providerTarget], ['baseline', row.baselineProvider], ['candidate', row.candidateProvider]] as const) {
      if (target) console.log('  ' + label + ': ' + plain(target.url) + ' (' + target.mode + (target.id ? ', ' + plain(target.id) : '') + ')');
    }
    for (const result of row.results) {
      console.log('  ' + result.status.toUpperCase() + '  ' + plain(result.scenario));
      const failures = 'baseline' in result ? [['baseline', result.baseline], ['candidate', result.candidate]] as const : [['verification', result]] as const;
      for (const [side, failure] of failures) if (failure.detail) console.log('    ' + side + ': ' + plain(failure.detail));
    }
  }
}
function identity(url: string, mode: 'baseline' | 'candidate', id?: string): ProviderIdentity {
  if (id !== undefined && (!id.trim() || id.length > 128 || /[\x00-\x1f\x7f]/.test(id))) throw new Error('Invalid provider identity label');
  return { url, mode, ...(id === undefined ? {} : { id }) };
}
async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    catalog: { type: 'string' }, provider: { type: 'string' }, url: { type: 'string' }, baseline: { type: 'string' }, candidate: { type: 'string' },
    version: { type: 'string', default: 'baseline' }, json: { type: 'boolean', default: false }, text: { type: 'boolean', default: false },
    'provider-id': {type:'string'}, 'baseline-id': {type:'string'}, 'candidate-id': {type:'string'}
  } });
  const [command, path, componentId] = positionals;
  if (values.json && values.text) throw new Error('Choose either --json or --text');
  if (command === 'catalog') {
    if (!path || positionals.length > 3 || values.provider || values.url || values.baseline || values.candidate || values['provider-id'] || values['baseline-id'] || values['candidate-id'] || values.version !== 'baseline') throw new Error('Usage: ui-pact catalog list|show [component-id] [--catalog FILE] [--json|--text]');
    await catalogCommand(path, componentId, values.catalog, values.text);
    return;
  }
  if (values.catalog !== undefined) throw new Error('--catalog is only supported by catalog commands');
  if (!path || positionals.length !== 2 || !['validate','verify','compare'].includes(command)) throw new Error('Usage: ui-pact validate|verify|compare <file-or-directory> [--url URL] [--baseline URL --candidate URL] [--version baseline|candidate] [--provider FILE] [--json|--text]; or ui-pact catalog list|show [component-id]');
  const contracts = await load(path);
  if (command === 'validate') {
    const report = contracts.map(({file}) => ({file, status:'valid'}));
    if (values.text) for (const row of report) console.log('VALID ' + plain(row.file));
    else console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (values.version !== 'baseline' && values.version !== 'candidate') throw new Error('Unsupported version');
  const compare = command === 'compare';
  const base = providerURL(compare ? values.baseline : values.url);
  const candidate = compare ? providerURL(values.candidate) : base;
  const firstTarget = identity(base, compare ? 'baseline' : values.version, compare ? values['baseline-id'] : values['provider-id']);
  const secondTarget = compare ? identity(candidate, 'candidate', values['candidate-id']) : undefined;
  const config = values.provider ? parseProviderConfig(await readBoundedJson(values.provider)) : undefined;
  for (const {contract} of contracts) validateContractTargets(contract, config);
  const browser = await chromium.launch({ timeout: 15_000 });
  const signal = AbortSignal.timeout(RUN_TIMEOUT_MS);
  try {
    const report: Report[] = [];
    let exit = 0;
    for (const {file, contract} of contracts) {
      const first = await verifyPortable(contract, portableBrowser(browser, base, firstTarget.mode, config), {signal});
      const common = {file, consumer:contract.consumer, provider:contract.provider, component:contract.component};
      if (!compare) {
        report.push({...common, providerTarget:firstTarget, results:first});
        for (const r of first) exit = Math.max(exit, r.status === 'error' ? 2 : r.status === 'fail' ? 1 : 0);
      } else {
        const second = await verifyPortable(contract, portableBrowser(browser, candidate, 'candidate', config), {signal});
        const results = first.map((baseline,i) => ({scenario:baseline.scenario, baseline, candidate:second[i], status:classify(baseline,second[i])}));
        report.push({...common, baselineProvider:firstTarget,candidateProvider:secondTarget,results});
        for (const r of results) exit = Math.max(exit, r.status === 'inconclusive' ? 2 : r.status === 'regression' ? 1 : 0);
      }
    }
    if (values.text) printText(report);
    else console.log(JSON.stringify(report, null, 2));
    process.exitCode = exit;
  } finally { await deadline(browser.close(), AbortSignal.timeout(CLEANUP_TIMEOUT_MS)); }
}
main().catch(error => { console.error(String(error)); process.exitCode = 2; });

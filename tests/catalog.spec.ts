import { test, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseCatalog } from '../src/catalog';
import catalog from '../examples/design-system/catalog.json' with { type: 'json' };
import * as components from '../examples/design-system/index';

const run = promisify(execFile);
const cli = (...args: string[]) => run(process.execPath, ['--import', 'tsx', 'src/cli.ts', ...args]);

test('catalog describes actual reusable exports', () => {
  const parsed = parseCatalog(catalog);
  expect(parsed.components.map(c => c.id)).toEqual(['Select', 'Toggle']);
  for (const component of parsed.components) expect(typeof components[component.importName as keyof typeof components]).toBe('function');
});

test('rejects malformed or duplicate catalog entries', () => {
  expect(() => parseCatalog({ ...catalog, schemaVersion: 2 })).toThrow('Invalid catalog');
  expect(() => parseCatalog({ ...catalog, components: [...catalog.components, catalog.components[0]] })).toThrow('Duplicate catalog component ID');
  expect(() => parseCatalog({ ...catalog, components: [{ ...catalog.components[0], props: [] }] })).toThrow('Invalid catalog');
});

test('CLI exposes discovery without launching a browser', async () => {
  const list = JSON.parse((await cli('catalog', 'list')).stdout);
  expect(list.components).toHaveLength(2);
  expect(list.components[0].props).toBeUndefined();
  const detail = JSON.parse((await cli('catalog', 'show', 'Select')).stdout);
  expect(detail.component).toMatchObject({ id: 'Select', events: [{ name: 'change', payload: 'string' }] });
  expect((await cli('catalog', 'show', 'Toggle', '--text')).stdout).toContain('boolean');
  await expect(cli('catalog', 'show', 'Unknown')).rejects.toMatchObject({ code: 2 });
  await expect(cli('catalog', 'list', '--catalog', 'contracts/select.v2.json')).rejects.toMatchObject({ code: 2 });
});

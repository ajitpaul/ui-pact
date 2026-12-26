import Ajv from 'ajv';
import schema from '../schemas/catalog-v1.json' with { type: 'json' };
import { fileURLToPath } from 'node:url';
import { assertJsonBudget, readBoundedJson } from './limits';

type Component = {
  id: string;
  importName: string;
  status: 'experimental' | 'stable' | 'deprecated';
  purpose: string;
  props: { name: string; type: string; required: boolean; description: string }[];
  events: { name: string; payload: string; description: string }[];
  behavior: string[];
  example: string;
};
type Catalog = { schemaVersion: 1; provider: string; package: string; version: string; components: Component[] };
const validate = new Ajv({ allErrors: true }).compile<Catalog>(schema);

export function parseCatalog(value: unknown): Catalog {
  assertJsonBudget(value);
  if (!validate(value)) throw new Error('Invalid catalog: ' + JSON.stringify(validate.errors));
  const unique = (values: string[], label: string) => {
    if (new Set(values).size !== values.length) throw new Error('Duplicate catalog ' + label);
  };
  unique(value.components.map(c => c.id), 'component ID');
  unique(value.components.map(c => c.importName), 'import name');
  for (const component of value.components) {
    unique(component.props.map(p => p.name), 'prop name');
    unique(component.events.map(e => e.name), 'event name');
  }
  return value;
}

export async function catalogCommand(action: string, id: string | undefined, path: string | undefined, text: boolean) {
  if ((action !== 'list' && action !== 'show') || (action === 'show' ? !id : id !== undefined)) {
    throw new Error('Usage: ui-pact catalog list|show [component-id] [--catalog FILE] [--json|--text]');
  }
  const { components, ...identity } = parseCatalog(await readBoundedJson(path ?? fileURLToPath(new URL('../examples/design-system/catalog.json', import.meta.url))));
  const selection = action === 'show' ? components.find(c => c.id === id) : undefined;
  if (action === 'show' && !selection) throw new Error('Unknown catalog component: ' + JSON.stringify(id));
  const result = selection ? { ...identity, component: selection } : {
    ...identity, components: components.map(({ id, importName, status, purpose }) => ({ id, importName, status, purpose }))
  };
  // Escape terminal control characters in catalog data. JSON is also the default machine-readable format.
  if (!text) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(JSON.stringify(identity.provider) + ' / ' + JSON.stringify(identity.package) + ' @ ' + JSON.stringify(identity.version));
    for (const component of selection ? [selection] : components) {
      console.log(JSON.stringify(component.id) + ' (' + component.status + '): ' + JSON.stringify(component.purpose));
      if (selection) {
        console.log('  import: ' + JSON.stringify(component.importName));
        for (const prop of component.props) console.log('  prop: ' + JSON.stringify(prop));
        for (const event of component.events) console.log('  event: ' + JSON.stringify(event));
        for (const behavior of component.behavior) console.log('  behavior: ' + JSON.stringify(behavior));
        console.log('  example: ' + JSON.stringify(component.example));
      }
    }
  }
}

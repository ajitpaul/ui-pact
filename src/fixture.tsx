import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Select, RegressedSelect, Toggle } from '../examples/design-system/index';
import '../examples/design-system/styles.css';

const params = new URLSearchParams(location.search);
function ToggleFixture() {
  const inputs = JSON.parse(params.get('inputs') ?? '{"checked":false}') as { checked: boolean; structured?: boolean };
  const [checked, setChecked] = useState(inputs.checked);
  const [events, setEvents] = useState<(string | { checked: boolean; metadata: { source: string } })[]>([]);
  return <><Toggle label="Toggle" triggerTestId="toggle-trigger" checked={checked} onChange={next => {
    setChecked(next);
    setEvents(old => [...old, inputs.structured ? { checked: next, metadata: { source: 'click' } } : String(next)]);
  }} /><output data-testid="events">{JSON.stringify(events)}</output></>;
}
function Fixture() {
  const inputs = JSON.parse(params.get('inputs') ?? '{"value":"Basic","options":["Basic","Premium"]}') as { value: string; options: string[] };
  const [value, setValue] = useState(inputs.value);
  const [events, setEvents] = useState<string[]>([]);
  const Component = params.get('version') === 'candidate' ? RegressedSelect : Select;
  return <><Component label="Plan" triggerTestId="select-trigger" options={inputs.options} value={value}
    onChange={v => { setValue(v); setEvents(old => [...old, v]); }} /><output data-testid="events">{JSON.stringify(events)}</output></>;
}
createRoot(document.getElementById('root')!).render(params.get('component') === 'Toggle' ? <ToggleFixture /> : <Fixture />);

import { useState } from 'react';
import { createRoot } from 'react-dom/client';

type SelectProps = { value: string; options: string[]; onChange: (value: string) => void };
function Select({ value, options, onChange, candidate }: SelectProps & { candidate: boolean }) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  return <div><button data-testid="select-trigger" aria-expanded={open} aria-haspopup="listbox" onClick={() => { setHighlight(Math.max(0, options.indexOf(value))); setOpen(true); }}
    onKeyDown={e => {
      if (!open) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.min(highlight + 1, options.length - 1);
        setHighlight(next);
        if (candidate) onChange(options[next]);
      } else if (e.key === 'Enter') {
        e.preventDefault(); onChange(options[highlight]); setOpen(false);
      }
    }}>{value}</button>
    {open && <ul role="listbox">{options.map((option, i) => <li key={option} role="option" aria-selected={i === highlight}>{option}</li>)}</ul>}
  </div>;
}
function ToggleFixture() {
  const params = new URLSearchParams(location.search);
  const inputs = JSON.parse(params.get('inputs') ?? '{}') as { checked: boolean; structured?: boolean };
  const [checked, setChecked] = useState(inputs.checked);
  const [events, setEvents] = useState<(string | { checked: boolean; metadata: { source: string } })[]>([]);
  return <><button data-testid="toggle-trigger" aria-pressed={checked} onClick={() => {
    setChecked(!checked);
    setEvents(old => [...old, inputs.structured ? { checked: !checked, metadata: { source: 'click' } } : String(!checked)]);
  }}>Toggle</button><output data-testid="events">{JSON.stringify(events)}</output></>;
}
function Fixture() {
  const params = new URLSearchParams(location.search);
  const inputs = JSON.parse(params.get('inputs') ?? '{}') as { value: string; options: string[] };
  const [value, setValue] = useState(inputs.value);
  const [events, setEvents] = useState<string[]>([]);
  return <><Select {...inputs} value={value} candidate={params.get('version') === 'candidate'} onChange={v => { setValue(v); setEvents(old => [...old, v]); }} /><output data-testid="events">{JSON.stringify(events)}</output></>;
}
createRoot(document.getElementById('root')!).render(new URLSearchParams(location.search).get('component') === 'Toggle' ? <ToggleFixture /> : <Fixture />);

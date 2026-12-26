import { useId, useState } from 'react';

export type SelectProps = {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  triggerTestId?: string;
};

function SelectControl({ label, value, options, onChange, triggerTestId, emitOnNavigate = false }: SelectProps & { emitOnNavigate?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(0, options.indexOf(value));
  const index = Math.min(active, Math.max(0, options.length - 1));
  const show = () => { setActive(selected); setOpen(true); };
  const confirm = (i: number) => {
    if (options[i] !== undefined) onChange(options[i]);
    setOpen(false);
  };
  const navigate = (i: number) => {
    const next = Math.max(0, Math.min(i, options.length - 1));
    setActive(next);
    if (emitOnNavigate && next !== index && options[next] !== undefined) onChange(options[next]);
  };
  return <div className="pact-select">
    <span id={id + '-label'} className="pact-label">{label}</span>
    <button type="button" className="pact-control" role="combobox" data-testid={triggerTestId}
      aria-labelledby={id + '-label'} aria-expanded={open} aria-haspopup="listbox"
      aria-controls={open ? id + '-options' : undefined}
      aria-activedescendant={open && options.length ? id + '-option-' + index : undefined}
      disabled={!options.length} onBlur={() => setOpen(false)}
      onClick={() => open ? setOpen(false) : show()}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); }
        else if (e.key === 'Tab') setOpen(false);
        else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
          e.preventDefault();
          if (!open) { show(); return; }
          navigate(e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : index + (e.key === 'ArrowDown' ? 1 : -1));
        } else if (open && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault(); confirm(index);
        }
      }}>{value}</button>
    {open && <ul className="pact-options" id={id + '-options'} role="listbox" aria-labelledby={id + '-label'}>
      {options.map((option, i) => <li key={option} id={id + '-option-' + i} role="option"
        aria-selected={option === value} data-active={i === index}
        onMouseDown={e => e.preventDefault()} onClick={() => confirm(i)}>{option}</li>)}
    </ul>}
  </div>;
}

/** Controlled selection; navigation does not commit a value. */
export function Select(props: SelectProps) { return <SelectControl {...props} />; }

/** Deliberately incompatible example for verification; do not use in applications. */
export function RegressedSelect(props: SelectProps) { return <SelectControl {...props} emitOnNavigate />; }

export type ToggleProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  triggerTestId?: string;
};

export function Toggle({ label, checked, onChange, triggerTestId }: ToggleProps) {
  return <button type="button" className="pact-control pact-toggle" data-testid={triggerTestId}
    aria-pressed={checked} onClick={() => onChange(!checked)}>{label}</button>;
}

import React, { useEffect, useRef, useState } from 'react';

// Custom dropdown (replaces the native <select>). options: [{ value, label }].
// ponytail: popup always opens downward; add flip-on-overflow if one ever sits at the page bottom.
interface SelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string; // accessible name of the trigger button
  disabled?: boolean;
}

export default function Select<T extends string>({ value, onChange, options, label, disabled = false }: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.findIndex((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function toggle() {
    if (disabled) return;

    setActive(Math.max(selected, 0));
    setOpen((o) => !o);
  }

  function pick(i: number) {
    onChange(options[i].value);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape' && open) e.preventDefault(); // keep an enclosing <dialog> open
    if (e.key === 'Escape' || e.key === 'Tab') return setOpen(false);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return toggle();
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
    } else if (open && e.key === 'Enter') {
      e.preventDefault();
      pick(active);
    }
  }

  return (
    <div className="select" ref={ref}>
      <button
        type="button"
        className="select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={onKeyDown}
        disabled={disabled}
      >
        {options[selected]?.label}
        <span className="select-caret" />
      </button>
      {open && (
        <ul className="select-menu" role="listbox">
          {options.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={i === selected}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

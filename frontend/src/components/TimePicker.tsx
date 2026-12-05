import React, { useEffect, useRef, useState } from 'react';

// Custom time picker (replaces <input type="time">). value is 'HH:MM' or '' for none.
// Shown as 12-hour with AM/PM; the value stays 24-hour. Reuses the .select-* styles. Minutes go in steps of 5.
interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  label: string; // accessible name of the trigger button
  placeholder?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 12 }, (_, i) => pad(i + 1));
const PERIODS = ['AM', 'PM'];
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

const to12 = (h24: number) => pad(h24 % 12 || 12);
const to24 = (h12: string, period: string) => pad((Number(h12) % 12) + (period === 'PM' ? 12 : 0));

export default function TimePicker({ value, onChange, label, placeholder = 'No expiry' }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [h24, minute] = value ? value.split(':') : ['', ''];
  const hour = h24 ? to12(Number(h24)) : '';
  const period = h24 ? (Number(h24) < 12 ? 'AM' : 'PM') : '';

  useEffect(() => {
    if (!open) return;
    // Bring the selected hour and minute into view.
    ref.current?.querySelectorAll<HTMLElement>('[aria-pressed="true"]').forEach((el) => {
      const col = el.parentElement!;
      col.scrollTop = el.offsetTop - col.clientHeight / 2;
    });
  }, [open]);

  // Close when focus or a click leaves the picker. Tab can move through the popup first.
  function onBlur(e: React.FocusEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault(); // keep an enclosing <dialog> open
    setOpen(false);
  }

  // Parts not chosen yet default to the current time.
  const nowHour = new Date().getHours();
  const pickHour = (h: string) => onChange(`${to24(h, period || (nowHour < 12 ? 'AM' : 'PM'))}:${minute || '00'}`);
  const pickMinute = (m: string) => onChange(`${h24 || pad(nowHour)}:${m}`);
  const pickPeriod = (p: string) => onChange(`${to24(hour || to12(nowHour), p)}:${minute || '00'}`);

  return (
    <div className="select timepicker" ref={ref} onBlur={onBlur} onKeyDown={onKeyDown}>
      <button type="button" className="select-trigger" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {value ? `${hour}:${minute} ${period}` : placeholder}
        <span className="select-caret" />
      </button>
      {open && (
        <div className="select-menu timepicker-menu" role="dialog" aria-label={label}>
          <div className="timepicker-col" aria-label="Hour">
            {HOURS.map((h) => (
              <button type="button" key={h} aria-pressed={h === hour} onClick={() => pickHour(h)}>{h}</button>
            ))}
          </div>
          <div className="timepicker-col" aria-label="Minute">
            {MINUTES.map((m) => (
              <button type="button" key={m} aria-pressed={m === minute} onClick={() => pickMinute(m)}>{m}</button>
            ))}
          </div>
          <div className="timepicker-col" aria-label="AM or PM">
            {PERIODS.map((p) => (
              <button type="button" key={p} aria-pressed={p === period} onClick={() => pickPeriod(p)}>{p}</button>
            ))}
          </div>
          <div className="timepicker-actions">
            <button type="button" onClick={() => { onChange(''); setOpen(false); }}>Clear</button>
            <button type="button" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

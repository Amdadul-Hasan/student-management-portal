import React, { useEffect, useState } from 'react';

// DB timestamps are UTC 'YYYY-MM-DD HH:MM:SS'.
export const parseUtc = (utc: string) => new Date(utc.replace(' ', 'T') + 'Z');

const pad = (n: number) => String(n).padStart(2, '0');
export function fmtDuration(ms: number) {
  const s = Math.floor(Math.max(ms, 0) / 1000);
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

interface Props {
  startedAt: string;
  expiresAt: string | null;
  present: number;
  total: number;
}

// Timer counts down to expires_at, or up from started_at when the session has no expiry.
export default function SessionStats({ startedAt, expiresAt, present, total }: Props) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="session-stats">
      <div className="stat">
        <span className="stat-value">{fmtDuration(expiresAt ? parseUtc(expiresAt).getTime() - now : now - parseUtc(startedAt).getTime())}</span>
        <span className="stat-label">{expiresAt ? 'Time left' : 'Elapsed'}</span>
      </div>
      <div className="stat">
        <span className="stat-value">{present}</span>
        <span className="stat-label">Present</span>
      </div>
      <div className="stat">
        <span className="stat-value">{total - present}</span>
        <span className="stat-label">Absent</span>
      </div>
    </div>
  );
}

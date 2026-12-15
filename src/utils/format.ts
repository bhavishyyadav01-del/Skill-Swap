export function formatDateTime(epochMs: number): string {
  const date = new Date(epochMs);
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeRange(startMs: number, durationMinutes: number): string {
  const start = new Date(startMs);
  const end = new Date(startMs + durationMinutes * 60_000);
  const dayPart = start.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const startTime = start.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const endTime = end.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${dayPart} · ${startTime} – ${endTime}`;
}

export function formatRelativeTime(targetMs: number, now: number = Date.now()): string {
  const diffMs = targetMs - now;
  const absMins = Math.round(Math.abs(diffMs) / 60_000);

  if (absMins < 1) return 'Now';
  if (absMins < 60) {
    return diffMs >= 0 ? `In ${absMins}m` : `${absMins}m ago`;
  }
  const absHours = Math.round(absMins / 60);
  if (absHours < 24) {
    return diffMs >= 0 ? `In ${absHours}h` : `${absHours}h ago`;
  }
  const absDays = Math.round(absHours / 24);
  return diffMs >= 0 ? `In ${absDays}d` : `${absDays}d ago`;
}

export function formatDateInputDefault(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 60 * 60_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

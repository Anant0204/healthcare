function toUtcDayMs(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function getActionAgeInfo(action, now = new Date()) {
  if (!action?.createdAt) {
    return {
      daysOpen: 0,
      overdue: false,
      label: 'Opened today',
      variant: 'neutral',
    };
  }

  const isCompleted = action.status === 'COMPLETED';
  const isClosed = isCompleted || action.status === 'CANCELLED';
  const endSource = isCompleted && action.completedAt ? action.completedAt : now;

  const startMs = toUtcDayMs(action.createdAt);
  const endMs = toUtcDayMs(endSource);
  const daysOpen =
    startMs !== null && endMs !== null ? Math.max(0, Math.floor((endMs - startMs) / 86400000)) : 0;

  const todayKey = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);
  const dueKey = action.dueDate ? String(action.dueDate).slice(0, 10) : null;
  const overdue = Boolean(!isClosed && dueKey && dueKey < todayKey);

  let label;
  if (isCompleted) {
    label = `Closed after ${daysOpen} ${daysOpen === 1 ? 'day' : 'days'}`;
  } else if (daysOpen === 0) {
    label = 'Opened today';
  } else {
    label = `Open ${daysOpen} ${daysOpen === 1 ? 'day' : 'days'}`;
  }

  let variant = 'neutral';
  if (overdue || daysOpen > 30) {
    variant = 'danger';
  } else if (daysOpen >= 14) {
    variant = 'warning';
  }

  return {
    daysOpen,
    overdue,
    label,
    variant,
  };
}

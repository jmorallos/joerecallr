export function formatDuration(ms) {
  const totalSec = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (m === 0) return `${s}s`
  return `${m}m ${s}s`
}

export function formatDueLabel(dueAt, now = Date.now()) {
  if (!dueAt || dueAt <= now) return 'Due now'
  const days = Math.ceil((dueAt - now) / (24 * 60 * 60 * 1000))
  if (days === 1) return 'Due tomorrow'
  return `Due in ${days}d`
}

export function formatShortDateTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Lightweight card body parsing: fenced ``` blocks + inline `code`.
 * Shared by CardText UI and unit tests.
 */

export function parseCardSegments(raw) {
  const text = String(raw ?? '')
  const segments = []
  const fenceRe = /```([a-zA-Z0-9_+-]*)?\r?\n?([\s\S]*?)```/g
  let last = 0
  let match = fenceRe.exec(text)
  while (match) {
    if (match.index > last) {
      segments.push({ type: 'prose', text: text.slice(last, match.index) })
    }
    segments.push({
      type: 'code',
      lang: (match[1] || '').trim(),
      text: match[2].replace(/\n$/, ''),
    })
    last = match.index + match[0].length
    match = fenceRe.exec(text)
  }
  if (last < text.length || segments.length === 0) {
    const rest = text.slice(last)
    if (rest || segments.length === 0) {
      segments.push({ type: 'prose', text: rest })
    }
  }
  return segments
}

/** Split prose on `inline` markers; returns alternating plain / code strings. */
export function splitInlineCode(text) {
  const parts = []
  const re = /`([^`]+)`/g
  let last = 0
  let match = re.exec(text)
  while (match) {
    if (match.index > last) {
      parts.push({ type: 'text', text: text.slice(last, match.index) })
    }
    parts.push({ type: 'code', text: match[1] })
    last = match.index + match[0].length
    match = re.exec(text)
  }
  if (last < text.length) parts.push({ type: 'text', text: text.slice(last) })
  if (parts.length === 0 && text) parts.push({ type: 'text', text })
  return parts
}

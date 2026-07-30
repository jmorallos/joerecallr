import { createId } from './id.js'

export const RATINGS = {
  GOT_IT: 'got_it',
  STRUGGLED: 'struggled',
  SKIP: 'skip',
}

export const STUDY_MODES = {
  PRESSURE: 'pressure',
  PACING: 'pacing',
}

export function createDeck(name = 'Untitled deck') {
  const now = Date.now()
  return {
    id: createId(),
    name: name.trim() || 'Untitled deck',
    createdAt: now,
    updatedAt: now,
  }
}

export function createCard({ deckId, front = '', back = '', tags = [] }) {
  const now = Date.now()
  return {
    id: createId(),
    deckId,
    front: String(front).trim(),
    back: String(back).trim(),
    tags: normalizeTags(tags),
    createdAt: now,
    updatedAt: now,
  }
}

export function createSrsState(cardId) {
  return {
    cardId,
    ease: 2.5,
    interval: 0,
    repetitions: 0,
    dueAt: Date.now(),
    lastRating: null,
  }
}

export function normalizeTags(tags) {
  if (!tags) return []
  const list = Array.isArray(tags) ? tags : String(tags).split(',')
  const seen = new Set()
  const result = []
  for (const raw of list) {
    const tag = String(raw).trim().toLowerCase()
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    result.push(tag)
  }
  return result
}

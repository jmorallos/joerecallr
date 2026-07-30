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

export const CARD_TYPES = {
  FLASHCARD: 'flashcard',
  MCQ: 'mcq',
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

export function createCard({
  deckId,
  type = CARD_TYPES.FLASHCARD,
  front = '',
  back = '',
  tags = [],
  choices = [],
  correctIndex = 0,
}) {
  const now = Date.now()
  const cardType = type === CARD_TYPES.MCQ ? CARD_TYPES.MCQ : CARD_TYPES.FLASHCARD
  const card = {
    id: createId(),
    deckId,
    type: cardType,
    front: String(front).trim(),
    back: String(back).trim(),
    tags: normalizeTags(tags),
    createdAt: now,
    updatedAt: now,
  }

  if (cardType === CARD_TYPES.MCQ) {
    const normalizedChoices = normalizeChoices(choices)
    let idx = Number(correctIndex)
    if (!Number.isFinite(idx) || idx < 0 || idx >= normalizedChoices.length) {
      idx = 0
    }
    card.choices = normalizedChoices
    card.correctIndex = idx
    card.back = normalizedChoices[idx] || card.back
  }

  return card
}

export function isMcq(card) {
  return card?.type === CARD_TYPES.MCQ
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

export function normalizeChoices(choices) {
  if (!Array.isArray(choices)) return []
  return choices.map((c) => String(c).trim()).filter(Boolean).slice(0, 6)
}

/** Shuffle choices for study; returns display options + correct display index. */
export function shuffleMcqChoices(card) {
  const choices = normalizeChoices(card?.choices || [])
  const correctIndex = Number(card?.correctIndex) || 0
  const indexed = choices.map((text, i) => ({ text, i }))
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[indexed[i], indexed[j]] = [indexed[j], indexed[i]]
  }
  const correctDisplayIndex = indexed.findIndex((x) => x.i === correctIndex)
  return {
    options: indexed.map((x) => x.text),
    correctDisplayIndex: correctDisplayIndex < 0 ? 0 : correctDisplayIndex,
  }
}

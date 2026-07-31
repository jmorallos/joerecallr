import { createId } from './id.js'

export const RATINGS = {
  AGAIN: 'again',
  HARD: 'hard',
  GOOD: 'good',
  EASY: 'easy',
  SKIP: 'skip',
}

/** Older sessions may still store these. */
export const LEGACY_RATINGS = {
  GOT_IT: 'got_it',
  STRUGGLED: 'struggled',
}

export function isFailRating(rating) {
  return rating === RATINGS.AGAIN || rating === LEGACY_RATINGS.STRUGGLED
}

/** Again + Hard (and legacy struggled) — cards to review as weak. */
export function isWeakRating(rating) {
  return isFailRating(rating) || rating === RATINGS.HARD
}

export function isPassRating(rating) {
  return (
    rating === RATINGS.GOOD ||
    rating === RATINGS.EASY ||
    rating === LEGACY_RATINGS.GOT_IT
  )
}

export const STUDY_MODES = {
  PRESSURE: 'pressure',
  PACING: 'pacing',
}

export const CARD_TYPES = {
  FLASHCARD: 'flashcard',
  MCQ: 'mcq',
  FILL: 'fill',
}

export function resolveCardType(type) {
  if (type === CARD_TYPES.MCQ) return CARD_TYPES.MCQ
  if (type === CARD_TYPES.FILL) return CARD_TYPES.FILL
  return CARD_TYPES.FLASHCARD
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
  acceptedAnswers = [],
}) {
  const now = Date.now()
  const cardType = resolveCardType(type)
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
  } else if (cardType === CARD_TYPES.FILL) {
    card.acceptedAnswers = normalizeAcceptedAnswers(acceptedAnswers, card.back)
  }

  return card
}

export function isMcq(card) {
  return card?.type === CARD_TYPES.MCQ
}

export function isFill(card) {
  return card?.type === CARD_TYPES.FILL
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

/** Lowercase, collapse whitespace, strip edge punctuation and leading articles. */
export function normalizeAnswerText(text) {
  let s = String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
  s = s.replace(/^[\s"'“”‘’([{]+/, '').replace(/[\s"'“”‘’)\]}.,;:!?…]+$/, '')
  s = s.replace(/^(a|an|the)\s+/, '')
  return s.replace(/\s+/g, ' ').trim()
}

/**
 * Alternate acceptable answers (display form preserved).
 * Excludes duplicates of the primary answer after normalization.
 */
export function normalizeAcceptedAnswers(list, primary = '') {
  const primaryKey = normalizeAnswerText(primary)
  const seen = new Set(primaryKey ? [primaryKey] : [])
  const result = []
  const raw = Array.isArray(list) ? list : String(list || '').split(',')
  for (const item of raw) {
    const text = String(item).trim()
    if (!text) continue
    const key = normalizeAnswerText(text)
    if (!key || seen.has(key)) continue
    seen.add(key)
    result.push(text)
  }
  return result.slice(0, 8)
}

export function getFillAnswerList(card) {
  const primary = String(card?.back || '').trim()
  const alts = normalizeAcceptedAnswers(card?.acceptedAnswers, primary)
  return primary ? [primary, ...alts] : alts
}

export function checkFillAnswer(input, card) {
  const guess = normalizeAnswerText(input)
  if (!guess) return false
  return getFillAnswerList(card).some((answer) => normalizeAnswerText(answer) === guess)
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

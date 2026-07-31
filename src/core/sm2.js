import { LEGACY_RATINGS, RATINGS } from './models.js'

/**
 * SM-2 update from a self-rating.
 * Grades: again (fail), hard (Q3), good (Q4). Easy (Q5) still accepted for older data. Skip unchanged.
 * Legacy got_it / struggled still accepted.
 */
export function applySm2(srsState, rating, now = Date.now()) {
  const state = {
    cardId: srsState.cardId,
    ease: srsState.ease ?? 2.5,
    interval: srsState.interval ?? 0,
    repetitions: srsState.repetitions ?? 0,
    dueAt: srsState.dueAt ?? now,
    lastRating: rating,
  }

  if (rating === RATINGS.SKIP) {
    return state
  }

  if (rating === RATINGS.AGAIN || rating === LEGACY_RATINGS.STRUGGLED) {
    state.repetitions = 0
    state.interval = 0
    state.ease = Math.max(1.3, state.ease - 0.2)
    state.dueAt = now
    return state
  }

  const quality = qualityFromRating(rating)
  state.ease = Math.max(
    1.3,
    state.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  )

  if (state.repetitions === 0) {
    state.interval = quality >= 5 ? 4 : 1
  } else if (state.repetitions === 1) {
    state.interval = quality >= 5 ? 10 : quality <= 3 ? 3 : 6
  } else if (quality <= 3) {
    state.interval = Math.max(1, Math.round(state.interval * 1.2))
  } else {
    state.interval = Math.round(state.interval * state.ease)
  }

  state.repetitions += 1
  state.dueAt = now + state.interval * 24 * 60 * 60 * 1000
  return state
}

function qualityFromRating(rating) {
  if (rating === RATINGS.HARD) return 3
  if (rating === RATINGS.EASY) return 5
  // GOOD or legacy GOT_IT
  return 4
}

export function isDue(srsState, now = Date.now()) {
  if (!srsState) return true
  return (srsState.dueAt ?? 0) <= now
}

export function filterDueCards(cards, srsByCardId, now = Date.now()) {
  return cards.filter((card) => isDue(srsByCardId[card.id], now))
}

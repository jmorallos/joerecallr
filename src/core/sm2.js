import { RATINGS } from './models.js'

/**
 * Classic SM-2 update from a self-rating.
 * Returns a new srs state object (does not mutate input).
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
    // Skip does not change schedule; still record last rating
    return state
  }

  if (rating === RATINGS.STRUGGLED) {
    state.repetitions = 0
    state.interval = 0
    state.ease = Math.max(1.3, state.ease - 0.2)
    state.dueAt = now
    return state
  }

  // got_it → quality 4
  const quality = 4
  state.ease = Math.max(
    1.3,
    state.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  )

  if (state.repetitions === 0) {
    state.interval = 1
  } else if (state.repetitions === 1) {
    state.interval = 6
  } else {
    state.interval = Math.round(state.interval * state.ease)
  }

  state.repetitions += 1
  state.dueAt = now + state.interval * 24 * 60 * 60 * 1000
  return state
}

export function isDue(srsState, now = Date.now()) {
  if (!srsState) return true
  return (srsState.dueAt ?? 0) <= now
}

export function filterDueCards(cards, srsByCardId, now = Date.now()) {
  return cards.filter((card) => isDue(srsByCardId[card.id], now))
}

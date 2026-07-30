import { RATINGS, STUDY_MODES } from './models.js'

export const DEFAULT_PRESSURE_SECONDS = 20

/**
 * Create a study session plan from cards.
 */
export function createSession({
  cards,
  mode = STUDY_MODES.PACING,
  pressureSeconds = DEFAULT_PRESSURE_SECONDS,
  tagFilter = null,
}) {
  let queue = [...cards]
  if (tagFilter) {
    const tag = String(tagFilter).toLowerCase()
    queue = queue.filter((c) => (c.tags || []).includes(tag))
  }

  return {
    mode,
    pressureSeconds: Number(pressureSeconds) || DEFAULT_PRESSURE_SECONDS,
    tagFilter: tagFilter || null,
    cardIds: queue.map((c) => c.id),
    results: [],
    startedAt: Date.now(),
  }
}

export function recordCardResult(session, result) {
  return {
    ...session,
    results: [...session.results, result],
  }
}

export function createCardResult({
  cardId,
  rating,
  elapsedMs,
  timedOut = false,
}) {
  return {
    cardId,
    rating,
    elapsedMs: Math.max(0, Math.round(elapsedMs)),
    timedOut: Boolean(timedOut),
  }
}

export function summarizeSession(session, cardsById) {
  const results = session.results || []
  const total = results.length
  const gotIt = results.filter((r) => r.rating === RATINGS.GOT_IT).length
  const struggled = results.filter((r) => r.rating === RATINGS.STRUGGLED).length
  const skipped = results.filter((r) => r.rating === RATINGS.SKIP).length
  const timedOut = results.filter((r) => r.timedOut).length
  const avgMs =
    total === 0
      ? 0
      : Math.round(results.reduce((sum, r) => sum + r.elapsedMs, 0) / total)

  const weakResults = results.filter(
    (r) => r.rating === RATINGS.STRUGGLED || r.timedOut,
  )
  const weakCards = weakResults
    .map((r) => cardsById[r.cardId])
    .filter(Boolean)

  return {
    total,
    gotIt,
    struggled,
    skipped,
    timedOut,
    avgMs,
    weakCards,
    weakCardIds: weakResults.map((r) => r.cardId),
    results,
    mode: session.mode,
    startedAt: session.startedAt,
    finishedAt: Date.now(),
  }
}

export function ratingFromTimeout() {
  return RATINGS.STRUGGLED
}

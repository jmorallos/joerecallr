import { RATINGS, STUDY_MODES } from './models.js'

export const DEFAULT_PRESSURE_SECONDS = 20

/** Fisher–Yates shuffle; returns a new array. */
export function shuffleCards(cards) {
  const queue = [...(cards || [])]
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[queue[i], queue[j]] = [queue[j], queue[i]]
  }
  return queue
}

/**
 * Create a study session plan from cards.
 * Card order is randomized each start so sessions don't feel passive.
 */
export function createSession({
  cards,
  mode = STUDY_MODES.PACING,
  pressureSeconds = DEFAULT_PRESSURE_SECONDS,
  tagFilter = null,
  shuffle = true,
}) {
  let queue = [...cards]
  if (tagFilter) {
    const tag = String(tagFilter).toLowerCase()
    queue = queue.filter((c) => (c.tags || []).includes(tag))
  }
  if (shuffle) queue = shuffleCards(queue)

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
    endedEarly: Boolean(session.endedEarly),
  }
}

/** Build a persistable session history record from a summary. */
export function toSessionRecord(deckId, summary) {
  return {
    deckId,
    mode: summary.mode,
    startedAt: summary.startedAt,
    finishedAt: summary.finishedAt,
    total: summary.total,
    gotIt: summary.gotIt,
    struggled: summary.struggled,
    skipped: summary.skipped,
    timedOut: summary.timedOut,
    avgMs: summary.avgMs,
    weakCardIds: summary.weakCardIds || [],
    endedEarly: Boolean(summary.endedEarly),
  }
}

export function ratingFromTimeout() {
  return RATINGS.STRUGGLED
}

export function aggregateSessionStats(sessions) {
  const list = sessions || []
  const sessionCount = list.length
  const cardsReviewed = list.reduce((sum, s) => sum + (s.total || 0), 0)
  const gotIt = list.reduce((sum, s) => sum + (s.gotIt || 0), 0)
  const struggled = list.reduce((sum, s) => sum + (s.struggled || 0), 0)
  const skipped = list.reduce((sum, s) => sum + (s.skipped || 0), 0)
  const timedOut = list.reduce((sum, s) => sum + (s.timedOut || 0), 0)
  const rated = gotIt + struggled + skipped
  const gotItPercent = rated === 0 ? 0 : Math.round((gotIt / rated) * 100)
  const avgMs =
    cardsReviewed === 0
      ? 0
      : Math.round(
          list.reduce((sum, s) => sum + (s.avgMs || 0) * (s.total || 0), 0) /
            cardsReviewed,
        )
  const lastStudiedAt = list.reduce(
    (max, s) => Math.max(max, s.finishedAt || 0),
    0,
  )

  return {
    sessionCount,
    cardsReviewed,
    gotIt,
    struggled,
    skipped,
    timedOut,
    gotItPercent,
    avgMs,
    lastStudiedAt: lastStudiedAt || null,
  }
}

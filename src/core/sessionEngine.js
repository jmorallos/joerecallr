import {
  LEGACY_RATINGS,
  RATINGS,
  STUDY_MODES,
  isFailRating,
  isPassRating,
  isWeakRating,
} from './models.js'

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
  const again = results.filter((r) => isFailRating(r.rating)).length
  const hard = results.filter((r) => r.rating === RATINGS.HARD).length
  const good = results.filter(
    (r) => r.rating === RATINGS.GOOD || r.rating === LEGACY_RATINGS.GOT_IT,
  ).length
  const easy = results.filter((r) => r.rating === RATINGS.EASY).length
  const skipped = results.filter((r) => r.rating === RATINGS.SKIP).length
  const timedOut = results.filter((r) => r.timedOut).length
  const avgMs =
    total === 0
      ? 0
      : Math.round(results.reduce((sum, r) => sum + r.elapsedMs, 0) / total)

  const weakCardIds = uniqueCardIds(
    results.filter((r) => isWeakRating(r.rating) || r.timedOut),
  )
  const goodCardIds = uniqueCardIds(
    results.filter((r) => isPassRating(r.rating)),
  )
  const skippedCardIds = uniqueCardIds(
    results.filter((r) => r.rating === RATINGS.SKIP),
  )

  const weakCards = weakCardIds.map((id) => cardsById[id]).filter(Boolean)
  const goodCards = goodCardIds.map((id) => cardsById[id]).filter(Boolean)
  const skippedCards = skippedCardIds.map((id) => cardsById[id]).filter(Boolean)

  const gotIt = good + easy
  const struggled = again
  const score = gotIt
  const scoreTotal = total

  return {
    total,
    again,
    hard,
    good,
    easy,
    gotIt,
    struggled,
    skipped,
    timedOut,
    avgMs,
    score,
    scoreTotal,
    weakCards,
    weakCardIds,
    goodCards,
    goodCardIds,
    skippedCards,
    skippedCardIds,
    results,
    mode: session.mode,
    startedAt: session.startedAt,
    finishedAt: Date.now(),
    endedEarly: Boolean(session.endedEarly),
  }
}

function uniqueCardIds(resultRows) {
  const seen = new Set()
  const ids = []
  for (const r of resultRows) {
    if (seen.has(r.cardId)) continue
    seen.add(r.cardId)
    ids.push(r.cardId)
  }
  return ids
}

/** Build a persistable session history record from a summary. */
export function toSessionRecord(deckId, summary) {
  return {
    deckId,
    mode: summary.mode,
    startedAt: summary.startedAt,
    finishedAt: summary.finishedAt,
    total: summary.total,
    again: summary.again || 0,
    hard: summary.hard || 0,
    good: summary.good || 0,
    easy: summary.easy || 0,
    gotIt: summary.gotIt || 0,
    struggled: summary.struggled || 0,
    skipped: summary.skipped || 0,
    timedOut: summary.timedOut || 0,
    avgMs: summary.avgMs || 0,
    score: summary.score ?? summary.gotIt ?? 0,
    scoreTotal: summary.scoreTotal ?? summary.total ?? 0,
    weakCardIds: summary.weakCardIds || [],
    goodCardIds: summary.goodCardIds || [],
    skippedCardIds: summary.skippedCardIds || [],
    endedEarly: Boolean(summary.endedEarly),
  }
}

export function ratingFromTimeout() {
  return RATINGS.AGAIN
}

export function aggregateSessionStats(sessions) {
  const list = sessions || []
  const sessionCount = list.length
  const cardsReviewed = list.reduce((sum, s) => sum + (s.total || 0), 0)
  const gotIt = list.reduce((sum, s) => sum + (s.gotIt || 0), 0)
  const struggled = list.reduce((sum, s) => sum + (s.struggled || 0), 0)
  const hard = list.reduce((sum, s) => sum + (s.hard || 0), 0)
  const skipped = list.reduce((sum, s) => sum + (s.skipped || 0), 0)
  const timedOut = list.reduce((sum, s) => sum + (s.timedOut || 0), 0)
  const rated = gotIt + struggled + hard + skipped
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
    hard,
    skipped,
    timedOut,
    gotItPercent,
    avgMs,
    lastStudiedAt: lastStudiedAt || null,
  }
}

export { isPassRating }

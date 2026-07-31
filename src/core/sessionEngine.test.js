import { describe, expect, it } from 'vitest'
import { RATINGS, STUDY_MODES } from './models.js'
import {
  createCardResult,
  createSession,
  recordCardResult,
  summarizeSession,
  toSessionRecord,
  aggregateSessionStats,
} from './sessionEngine.js'

describe('createSession', () => {
  it('builds cardIds from cards', () => {
    const cards = [{ id: '1' }, { id: '2' }, { id: '3' }]
    const session = createSession({
      cards,
      mode: STUDY_MODES.PACING,
      shuffle: false,
    })
    expect(session.cardIds).toEqual(['1', '2', '3'])
    expect(session.results).toEqual([])
    expect(session.mode).toBe(STUDY_MODES.PACING)
  })

  it('filters by tag', () => {
    const cards = [
      { id: '1', tags: ['bio'] },
      { id: '2', tags: ['chem'] },
    ]
    const session = createSession({
      cards,
      tagFilter: 'bio',
      shuffle: false,
    })
    expect(session.cardIds).toEqual(['1'])
  })
})

describe('summarizeSession / toSessionRecord', () => {
  it('counts grades and weak cards', () => {
    let session = createSession({
      cards: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      shuffle: false,
    })
    session = recordCardResult(
      session,
      createCardResult({ cardId: 'a', rating: RATINGS.GOOD, elapsedMs: 1000 }),
    )
    session = recordCardResult(
      session,
      createCardResult({
        cardId: 'b',
        rating: RATINGS.AGAIN,
        elapsedMs: 2000,
        timedOut: true,
      }),
    )
    session = recordCardResult(
      session,
      createCardResult({ cardId: 'c', rating: RATINGS.SKIP, elapsedMs: 500 }),
    )
    session = recordCardResult(
      session,
      createCardResult({ cardId: 'd', rating: RATINGS.HARD, elapsedMs: 1500 }),
    )

    const cardsById = {
      a: { id: 'a', front: 'A', back: '1' },
      b: { id: 'b', front: 'B', back: '2' },
      c: { id: 'c', front: 'C', back: '3' },
      d: { id: 'd', front: 'D', back: '4' },
    }
    const summary = summarizeSession(session, cardsById)
    expect(summary.total).toBe(4)
    expect(summary.good).toBe(1)
    expect(summary.gotIt).toBe(1)
    expect(summary.score).toBe(1)
    expect(summary.scoreTotal).toBe(4)
    expect(summary.again).toBe(1)
    expect(summary.hard).toBe(1)
    expect(summary.struggled).toBe(1)
    expect(summary.skipped).toBe(1)
    expect(summary.timedOut).toBe(1)
    expect(summary.weakCardIds).toEqual(['b', 'd'])
    expect(summary.goodCardIds).toEqual(['a'])
    expect(summary.skippedCardIds).toEqual(['c'])
    expect(summary.avgMs).toBe(1250)

    const record = toSessionRecord('deck1', summary)
    expect(record.deckId).toBe('deck1')
    expect(record.gotIt).toBe(1)
    expect(record.score).toBe(1)
    expect(record.scoreTotal).toBe(4)
    expect(record.again).toBe(1)
    expect(record.weakCardIds).toEqual(['b', 'd'])
    expect(record.goodCardIds).toEqual(['a'])
    expect(record.skippedCardIds).toEqual(['c'])
  })
})

describe('aggregateSessionStats', () => {
  it('aggregates history rows', () => {
    const stats = aggregateSessionStats([
      { total: 10, gotIt: 7, struggled: 2, skipped: 1, timedOut: 0, avgMs: 1000, finishedAt: 100 },
      { total: 5, gotIt: 3, struggled: 2, skipped: 0, timedOut: 1, avgMs: 2000, finishedAt: 200 },
    ])
    expect(stats.sessionCount).toBe(2)
    expect(stats.cardsReviewed).toBe(15)
    expect(stats.gotIt).toBe(10)
    expect(stats.gotItPercent).toBe(67)
    expect(stats.lastStudiedAt).toBe(200)
  })
})

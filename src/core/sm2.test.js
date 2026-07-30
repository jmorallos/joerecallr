import { describe, expect, it } from 'vitest'
import { RATINGS, createSrsState } from './models.js'
import { applySm2, filterDueCards, isDue } from './sm2.js'

describe('applySm2', () => {
  const now = 1_700_000_000_000

  it('leaves schedule unchanged on skip', () => {
    const base = { ...createSrsState('c1'), dueAt: now + 86_400_000, interval: 3, repetitions: 2 }
    const next = applySm2(base, RATINGS.SKIP, now)
    expect(next.interval).toBe(3)
    expect(next.repetitions).toBe(2)
    expect(next.dueAt).toBe(base.dueAt)
    expect(next.lastRating).toBe(RATINGS.SKIP)
  })

  it('resets on struggled', () => {
    const base = {
      ...createSrsState('c1'),
      ease: 2.5,
      interval: 10,
      repetitions: 4,
      dueAt: now + 86_400_000,
    }
    const next = applySm2(base, RATINGS.STRUGGLED, now)
    expect(next.repetitions).toBe(0)
    expect(next.interval).toBe(0)
    expect(next.dueAt).toBe(now)
    expect(next.ease).toBe(2.3)
  })

  it('schedules first got_it for 1 day', () => {
    const base = createSrsState('c1')
    const next = applySm2(base, RATINGS.GOT_IT, now)
    expect(next.repetitions).toBe(1)
    expect(next.interval).toBe(1)
    expect(next.dueAt).toBe(now + 24 * 60 * 60 * 1000)
  })

  it('schedules second got_it for 6 days', () => {
    const first = applySm2(createSrsState('c1'), RATINGS.GOT_IT, now)
    const second = applySm2(first, RATINGS.GOT_IT, now)
    expect(second.repetitions).toBe(2)
    expect(second.interval).toBe(6)
  })
})

describe('isDue / filterDueCards', () => {
  const now = 1_000

  it('treats missing srs as due', () => {
    expect(isDue(null, now)).toBe(true)
  })

  it('filters due cards', () => {
    const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const srs = {
      a: { dueAt: 500 },
      b: { dueAt: 2000 },
      c: { dueAt: 1000 },
    }
    expect(filterDueCards(cards, srs, now).map((c) => c.id)).toEqual(['a', 'c'])
  })
})

import { describe, expect, it } from 'vitest'
import { CARD_TYPES, createCard, createDeck, createSrsState } from './models.js'

// Pure helpers mirrored from backup serialization for unit coverage without Dexie.
function serializeCard(card, srs) {
  const row = {
    type: card.type || CARD_TYPES.FLASHCARD,
    front: card.front,
    back: card.back,
    tags: card.tags || [],
  }
  if (row.type === CARD_TYPES.MCQ) {
    row.choices = card.choices || []
    row.correctIndex = card.correctIndex ?? 0
  }
  if (row.type === CARD_TYPES.FILL && (card.acceptedAnswers || []).length) {
    row.acceptedAnswers = card.acceptedAnswers
  }
  if (srs) {
    row.srs = {
      ease: srs.ease,
      interval: srs.interval,
      repetitions: srs.repetitions,
      dueAt: srs.dueAt,
      lastRating: srs.lastRating,
    }
  }
  return row
}

describe('backup card serialization shape', () => {
  it('round-trips fill + srs fields through JSON', () => {
    const deck = createDeck('Bio')
    const card = createCard({
      deckId: deck.id,
      type: CARD_TYPES.FILL,
      front: '_____ makes ATP',
      back: 'mitochondria',
      acceptedAnswers: ['mitochondrion'],
      tags: ['cell'],
    })
    const srs = { ...createSrsState(card.id), interval: 6, repetitions: 2 }
    const row = serializeCard(card, srs)
    const restored = JSON.parse(JSON.stringify(row))
    expect(restored.type).toBe(CARD_TYPES.FILL)
    expect(restored.acceptedAnswers).toContain('mitochondrion')
    expect(restored.srs.interval).toBe(6)

    const again = createCard({
      deckId: deck.id,
      type: restored.type,
      front: restored.front,
      back: restored.back,
      acceptedAnswers: restored.acceptedAnswers,
      tags: restored.tags,
    })
    expect(again.type).toBe(CARD_TYPES.FILL)
    expect(again.back).toBe('mitochondria')
  })

  it('serializes mcq choices', () => {
    const card = createCard({
      deckId: 'd',
      type: CARD_TYPES.MCQ,
      front: 'Q',
      choices: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
    })
    const row = serializeCard(card, null)
    expect(row.choices).toHaveLength(4)
    expect(row.correctIndex).toBe(2)
    expect(row.back).toBe('C')
  })
})

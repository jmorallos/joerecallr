import { describe, expect, it } from 'vitest'
import {
  CARD_TYPES,
  checkFillAnswer,
  createCard,
  getFillAnswerList,
  normalizeAnswerText,
} from './models.js'
import { parseFillResponse } from './responseParser.js'

describe('fill answer matching', () => {
  it('normalizes case and whitespace', () => {
    expect(normalizeAnswerText('  Glycolysis  ')).toBe('glycolysis')
  })

  it('strips articles and edge punctuation', () => {
    expect(normalizeAnswerText('The mitochondria!')).toBe('mitochondria')
    expect(normalizeAnswerText('"glycolysis."')).toBe('glycolysis')
  })

  it('accepts primary and aliases', () => {
    const card = createCard({
      deckId: 'd1',
      type: CARD_TYPES.FILL,
      front: 'Glucose → pyruvate is _____',
      back: 'glycolysis',
      acceptedAnswers: ['Embden-Meyerhof pathway', 'glycolysis'],
    })
    expect(getFillAnswerList(card)).toEqual(['glycolysis', 'Embden-Meyerhof pathway'])
    expect(checkFillAnswer('Glycolysis', card)).toBe(true)
    expect(checkFillAnswer('embden-meyerhof pathway', card)).toBe(true)
    expect(checkFillAnswer('krebs', card)).toBe(false)
  })
})

describe('parseFillResponse', () => {
  it('parses fill JSON with aliases', () => {
    const { cards, errors } = parseFillResponse(
      JSON.stringify([
        {
          front: 'ATP is made mainly in the _____',
          back: 'mitochondria',
          acceptedAnswers: ['mitochondrion'],
          tags: ['cell'],
        },
      ]),
    )
    expect(errors).toEqual([])
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.FILL)
    expect(cards[0].back).toBe('mitochondria')
    expect(cards[0].acceptedAnswers).toContain('mitochondrion')
  })
})

import { describe, expect, it } from 'vitest'
import { CARD_TYPES } from './models.js'
import { parseFlashcardResponse, parseMcqResponse } from './responseParser.js'

describe('parseFlashcardResponse', () => {
  it('parses a clean JSON array', () => {
    const { cards, errors } = parseFlashcardResponse(
      JSON.stringify([
        { front: 'Q1', back: 'A1', tags: ['bio'] },
        { front: 'Q2', back: 'A2' },
      ]),
    )
    expect(errors).toEqual([])
    expect(cards).toHaveLength(2)
    expect(cards[0]).toMatchObject({
      type: CARD_TYPES.FLASHCARD,
      front: 'Q1',
      back: 'A1',
      tags: ['bio'],
    })
  })

  it('parses fenced JSON with prose', () => {
    const paste = `Sure! Here you go:
\`\`\`json
[{"front":"Mitochondria","back":"Powerhouse of the cell","tags":["cell"]}]
\`\`\`
Hope that helps!`
    const { cards, errors } = parseFlashcardResponse(paste)
    expect(errors).toEqual([])
    expect(cards).toHaveLength(1)
    expect(cards[0].front).toBe('Mitochondria')
  })

  it('repairs unescaped quotes inside answers', () => {
    const paste = `[{"front":"Motto","back":"In "God" We Trust","tags":["history"]}]`
    const { cards } = parseFlashcardResponse(paste)
    expect(cards.length).toBeGreaterThanOrEqual(1)
    expect(cards[0].front).toBe('Motto')
    expect(cards[0].back).toContain('God')
  })

  it('returns an error for empty paste', () => {
    const { cards, errors } = parseFlashcardResponse('   ')
    expect(cards).toEqual([])
    expect(errors[0]).toMatch(/empty/i)
  })
})

describe('parseMcqResponse', () => {
  it('parses MCQ JSON', () => {
    const { cards, errors } = parseMcqResponse(
      JSON.stringify([
        {
          front: 'Which organelle?',
          choices: ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi'],
          correctIndex: 1,
          tags: ['cell'],
        },
      ]),
    )
    expect(errors).toEqual([])
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.MCQ)
    expect(cards[0].correctIndex).toBe(1)
    expect(cards[0].back).toBe('Mitochondria')
    expect(cards[0].choices).toHaveLength(4)
  })
})

import { describe, expect, it } from 'vitest'
import { CARD_TYPES } from './models.js'
import {
  parseFlashcardResponse,
  parseMcqResponse,
  parseStudyResponse,
} from './responseParser.js'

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

describe('parseStudyResponse', () => {
  it('auto-routes MCQ JSON when Format is fill', () => {
    const paste = JSON.stringify([
      {
        front: 'In what year did JavaScript originate?',
        choices: ['1990', '1995', '1999', '2001'],
        correctIndex: 1,
        tags: ['history'],
      },
    ])
    const { cards, errors, warnings, format } = parseStudyResponse(paste, 'fill')
    expect(format).toBe('mcq')
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.MCQ)
    expect(warnings[0]).toMatch(/Multiple choice/i)
    expect(errors).toEqual([])
  })

  it('auto-routes front+back JSON when Format is mcq', () => {
    const paste = JSON.stringify([{ front: 'Q', back: 'A', tags: ['t'] }])
    const { cards, format } = parseStudyResponse(paste, 'mcq')
    expect(format).toBe('flashcard')
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.FLASHCARD)
  })

  it('auto-routes blank cues to fill when Format is flashcard', () => {
    const paste = JSON.stringify([
      { front: 'The powerhouse of the cell is the _____.', back: 'mitochondria' },
    ])
    const { cards, format } = parseStudyResponse(paste, 'flashcard')
    expect(format).toBe('fill')
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.FILL)
  })

  it('keeps fill when front+back is ambiguous', () => {
    const paste = JSON.stringify([{ front: 'Capital of France?', back: 'Paris' }])
    const { cards, format, errors } = parseStudyResponse(paste, 'fill')
    expect(format).toBe('fill')
    expect(cards).toHaveLength(1)
    expect(cards[0].type).toBe(CARD_TYPES.FILL)
    expect(errors).toEqual([])
  })
})

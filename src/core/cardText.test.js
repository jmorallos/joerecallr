import { describe, expect, it } from 'vitest'
import { parseCardSegments, splitInlineCode } from './cardText.js'

describe('parseCardSegments', () => {
  it('returns plain prose when there are no fences', () => {
    expect(parseCardSegments('What does useMemo do?')).toEqual([
      { type: 'prose', text: 'What does useMemo do?' },
    ])
  })

  it('extracts fenced blocks with language tags', () => {
    const raw = 'Before\n```js\nconst x = 1\n```\nAfter'
    const segs = parseCardSegments(raw)
    expect(segs).toHaveLength(3)
    expect(segs[0]).toEqual({ type: 'prose', text: 'Before\n' })
    expect(segs[1]).toEqual({ type: 'code', lang: 'js', text: 'const x = 1' })
    expect(segs[2]).toEqual({ type: 'prose', text: '\nAfter' })
  })
})

describe('splitInlineCode', () => {
  it('splits inline code markers', () => {
    expect(splitInlineCode('Call `useMemo` here')).toEqual([
      { type: 'text', text: 'Call ' },
      { type: 'code', text: 'useMemo' },
      { type: 'text', text: ' here' },
    ])
  })
})

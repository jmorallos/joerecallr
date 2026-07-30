import {
  CARD_TYPES,
  createCard,
  createDeck,
  createSrsState,
  normalizeChoices,
  normalizeTags,
  resolveCardType,
} from '../core/models.js'
import { db } from './db.js'
import { getDeck, getSrsMap, listCards } from './decks.js'

const EXPORT_VERSION = 1

/**
 * Export a deck (cards + optional SRS) as a plain JSON-serializable object.
 */
export async function exportDeckBundle(deckId, { includeSrs = true } = {}) {
  const deck = await getDeck(deckId)
  if (!deck) throw new Error('Deck not found')
  const cards = await listCards(deckId)
  const srsMap = includeSrs ? await getSrsMap(cards.map((c) => c.id)) : {}
  return {
    app: 'jiarecallr',
    version: EXPORT_VERSION,
    exportedAt: Date.now(),
    deck: {
      name: deck.name,
      createdAt: deck.createdAt,
      updatedAt: deck.updatedAt,
    },
    cards: cards.map((card) => {
      const row = {
        id: card.id,
        type: card.type || CARD_TYPES.FLASHCARD,
        front: card.front,
        back: card.back,
        tags: card.tags || [],
        createdAt: card.createdAt,
        updatedAt: card.updatedAt,
      }
      if (row.type === CARD_TYPES.MCQ) {
        row.choices = card.choices || []
        row.correctIndex = card.correctIndex ?? 0
      }
      if (row.type === CARD_TYPES.FILL && (card.acceptedAnswers || []).length) {
        row.acceptedAnswers = card.acceptedAnswers
      }
      if (includeSrs && srsMap[card.id]) {
        const s = srsMap[card.id]
        row.srs = {
          ease: s.ease,
          interval: s.interval,
          repetitions: s.repetitions,
          dueAt: s.dueAt,
          lastRating: s.lastRating,
        }
      }
      return row
    }),
  }
}

export function downloadDeckJson(bundle, filename) {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename || `${slugify(bundle.deck?.name || 'deck')}.jiarecallr.json`
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Import a deck bundle. Creates a new deck (does not overwrite by id).
 * @returns {{ deck, cardCount }}
 */
export async function importDeckBundle(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!data || typeof data !== 'object') throw new Error('Invalid backup file.')
  if (data.app && data.app !== 'jiarecallr') {
    throw new Error('This file is not a JiaRecallr deck backup.')
  }

  const name = String(data.deck?.name || 'Imported deck').trim() || 'Imported deck'
  const deck = createDeck(name)
  const incoming = Array.isArray(data.cards) ? data.cards : []
  if (!incoming.length) throw new Error('Backup has no cards.')

  const cards = []
  const srsRows = []

  for (const item of incoming) {
    const front = String(item.front || '').trim()
    if (!front) continue
    const type = resolveCardType(item.type)
    const card = createCard({
      deckId: deck.id,
      type,
      front,
      back: item.back || '',
      tags: normalizeTags(item.tags),
      choices: type === CARD_TYPES.MCQ ? normalizeChoices(item.choices || []) : [],
      correctIndex: item.correctIndex,
      acceptedAnswers: item.acceptedAnswers,
    })
    // Stable-ish ids from export optional; always new ids via createCard
    cards.push(card)

    if (item.srs && typeof item.srs === 'object') {
      srsRows.push({
        ...createSrsState(card.id),
        ease: Number(item.srs.ease) || 2.5,
        interval: Number(item.srs.interval) || 0,
        repetitions: Number(item.srs.repetitions) || 0,
        dueAt: Number(item.srs.dueAt) || Date.now(),
        lastRating: item.srs.lastRating ?? null,
      })
    } else {
      srsRows.push(createSrsState(card.id))
    }
  }

  if (!cards.length) throw new Error('Backup has no usable cards.')

  await db.transaction('rw', db.decks, db.cards, db.srs, async () => {
    await db.decks.put(deck)
    await db.cards.bulkPut(cards)
    await db.srs.bulkPut(srsRows)
  })

  return { deck, cardCount: cards.length }
}

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'deck'
}

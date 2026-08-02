import { createId } from '../core/id.js'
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
import { deleteDeck, getDeck, getSrsMap, listCards, listDecks } from './decks.js'
import { listSessionsByDeck } from './sessions.js'

const EXPORT_VERSION = 2

function serializeCard(card, srs) {
  const row = {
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

function cardsFromIncoming(deckId, incoming) {
  const cards = []
  const srsRows = []
  for (const item of incoming) {
    const front = String(item.front || '').trim()
    if (!front) continue
    const type = resolveCardType(item.type)
    const card = createCard({
      deckId,
      type,
      front,
      back: item.back || '',
      tags: normalizeTags(item.tags),
      choices: type === CARD_TYPES.MCQ ? normalizeChoices(item.choices || []) : [],
      correctIndex: item.correctIndex,
      acceptedAnswers: item.acceptedAnswers,
    })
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
  return { cards, srsRows }
}

/**
 * Export a deck (cards + optional SRS) as a plain JSON-serializable object.
 */
export async function exportDeckBundle(deckId, { includeSrs = true } = {}) {
  const deck = await getDeck(deckId)
  if (!deck) throw new Error('Deck not found')
  const cards = await listCards(deckId)
  const srsMap = includeSrs ? await getSrsMap(cards.map((c) => c.id)) : {}
  return {
    app: 'joerecallr',
    version: EXPORT_VERSION,
    kind: 'deck',
    exportedAt: Date.now(),
    deck: {
      name: deck.name,
      createdAt: deck.createdAt,
      updatedAt: deck.updatedAt,
    },
    cards: cards.map((card) =>
      serializeCard(card, includeSrs ? srsMap[card.id] : null),
    ),
  }
}

/**
 * Export every deck (+ SRS + session history) as one library file.
 */
export async function exportLibraryBundle({
  includeSrs = true,
  includeSessions = true,
} = {}) {
  const decks = await listDecks()
  const outDecks = []
  for (const deck of decks) {
    const cards = await listCards(deck.id)
    const srsMap = includeSrs ? await getSrsMap(cards.map((c) => c.id)) : {}
    const entry = {
      name: deck.name,
      createdAt: deck.createdAt,
      updatedAt: deck.updatedAt,
      cards: cards.map((card) =>
        serializeCard(card, includeSrs ? srsMap[card.id] : null),
      ),
    }
    if (includeSessions) {
      entry.sessions = await listSessionsByDeck(deck.id, 100)
    }
    outDecks.push(entry)
  }
  return {
    app: 'joerecallr',
    version: EXPORT_VERSION,
    kind: 'library',
    exportedAt: Date.now(),
    decks: outDecks,
  }
}

export function downloadDeckJson(bundle, filename) {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const fallback =
    bundle.kind === 'library'
      ? 'joerecallr-library.json'
      : `${slugify(bundle.deck?.name || 'deck')}.joerecallr.json`
  a.download = filename || fallback
  a.click()
  URL.revokeObjectURL(url)
}

function parseBackupJson(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!data || typeof data !== 'object') throw new Error('Invalid backup file.')
  // Accept legacy JiaRecallr exports during rename.
  if (data.app && data.app !== 'joerecallr' && data.app !== 'jiarecallr') {
    throw new Error('This file is not a JoeRecallr deck backup.')
  }
  return data
}

/**
 * Import a single-deck bundle.
 * @param {{ mode?: 'create' | 'replace' }} options
 *   create — always new deck (default)
 *   replace — if a deck with the same name exists, replace it
 */
export async function importDeckBundle(raw, { mode = 'create' } = {}) {
  const data = parseBackupJson(raw)
  if (data.kind === 'library') {
    throw new Error('This is a full library backup. Use Import library instead.')
  }

  const name = String(data.deck?.name || 'Imported deck').trim() || 'Imported deck'
  const incoming = Array.isArray(data.cards) ? data.cards : []
  if (!incoming.length) throw new Error('Backup has no cards.')

  let deck
  if (mode === 'replace') {
    const existing = (await listDecks()).find(
      (d) => d.name.toLowerCase() === name.toLowerCase(),
    )
    if (existing) {
      await deleteDeck(existing.id)
      deck = {
        ...existing,
        name,
        updatedAt: Date.now(),
      }
    } else {
      deck = createDeck(name)
    }
  } else {
    deck = createDeck(name)
  }

  const { cards, srsRows } = cardsFromIncoming(deck.id, incoming)
  if (!cards.length) throw new Error('Backup has no usable cards.')

  await db.transaction('rw', db.decks, db.cards, db.srs, async () => {
    await db.decks.put(deck)
    await db.cards.bulkPut(cards)
    await db.srs.bulkPut(srsRows)
  })

  return { deck, cardCount: cards.length, replaced: mode === 'replace' }
}

/**
 * Import a library backup (one or more decks).
 * @param {{ mode?: 'create' | 'replace' }} options
 */
export async function importLibraryBundle(raw, { mode = 'create' } = {}) {
  const data = parseBackupJson(raw)
  const entries =
    data.kind === 'library'
      ? data.decks || []
      : data.deck
        ? [{ ...data.deck, cards: data.cards || [], sessions: data.sessions }]
        : []

  if (!entries.length) throw new Error('Library backup has no decks.')

  const results = []
  for (const entry of entries) {
    const name = String(entry.name || 'Imported deck').trim() || 'Imported deck'
    const incoming = Array.isArray(entry.cards) ? entry.cards : []
    if (!incoming.length) continue

    let deck
    let replaced = false
    if (mode === 'replace') {
      const existing = (await listDecks()).find(
        (d) => d.name.toLowerCase() === name.toLowerCase(),
      )
      if (existing) {
        await deleteDeck(existing.id)
        deck = { ...existing, name, updatedAt: Date.now() }
        replaced = true
      } else {
        deck = createDeck(name)
      }
    } else {
      deck = createDeck(name)
    }

    const { cards, srsRows } = cardsFromIncoming(deck.id, incoming)
    if (!cards.length) continue

    await db.transaction('rw', db.decks, db.cards, db.srs, db.sessions, async () => {
      await db.decks.put(deck)
      await db.cards.bulkPut(cards)
      await db.srs.bulkPut(srsRows)
      if (Array.isArray(entry.sessions) && entry.sessions.length) {
        for (const s of entry.sessions) {
          await db.sessions.put({
            ...s,
            id: s.id || createId(),
            deckId: deck.id,
          })
        }
      }
    })

    results.push({ deck, cardCount: cards.length, replaced })
  }

  if (!results.length) throw new Error('Library backup has no usable cards.')
  return {
    decks: results,
    deckCount: results.length,
    cardCount: results.reduce((sum, r) => sum + r.cardCount, 0),
  }
}

function slugify(name) {
  return (
    String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'deck'
  )
}

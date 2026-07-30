import {
  CARD_TYPES,
  createCard,
  createDeck,
  createSrsState,
  normalizeAcceptedAnswers,
  normalizeChoices,
  normalizeTags,
  resolveCardType,
} from '../core/models.js'
import { applySm2 } from '../core/sm2.js'
import { db } from './db.js'

export async function listDecks() {
  const decks = await db.decks.orderBy('updatedAt').reverse().toArray()
  return decks
}

export async function getDeck(deckId) {
  return db.decks.get(deckId)
}

export async function createAndSaveDeck(name) {
  const deck = createDeck(name)
  await db.decks.put(deck)
  return deck
}

export async function renameDeck(deckId, name) {
  const deck = await db.decks.get(deckId)
  if (!deck) throw new Error('Deck not found')
  const updated = {
    ...deck,
    name: String(name).trim() || deck.name,
    updatedAt: Date.now(),
  }
  await db.decks.put(updated)
  return updated
}

export async function deleteDeck(deckId) {
  const cards = await db.cards.where('deckId').equals(deckId).toArray()
  const cardIds = cards.map((c) => c.id)
  await db.transaction('rw', db.decks, db.cards, db.srs, db.sessions, async () => {
    await db.decks.delete(deckId)
    await db.cards.where('deckId').equals(deckId).delete()
    if (cardIds.length) {
      await db.srs.bulkDelete(cardIds)
    }
    await db.sessions.where('deckId').equals(deckId).delete()
  })
}

export async function listCards(deckId) {
  return db.cards.where('deckId').equals(deckId).sortBy('createdAt')
}

export async function getCard(cardId) {
  return db.cards.get(cardId)
}

export async function addCard(deckId, draft) {
  const card = createCard({ deckId, ...draft })
  const srs = createSrsState(card.id)
  await db.transaction('rw', db.cards, db.srs, db.decks, async () => {
    await db.cards.put(card)
    await db.srs.put(srs)
    await touchDeck(deckId)
  })
  return card
}

export async function addCardsBulk(deckId, drafts) {
  const cards = drafts.map((d) => createCard({ deckId, ...d }))
  const srsStates = cards.map((c) => createSrsState(c.id))
  await db.transaction('rw', db.cards, db.srs, db.decks, async () => {
    await db.cards.bulkPut(cards)
    await db.srs.bulkPut(srsStates)
    await touchDeck(deckId)
  })
  return cards
}

export async function updateCard(cardId, patch) {
  const card = await db.cards.get(cardId)
  if (!card) throw new Error('Card not found')

  const nextType =
    patch.type !== undefined
      ? resolveCardType(patch.type)
      : resolveCardType(card.type)

  const updated = {
    ...card,
    type: nextType,
    front: patch.front !== undefined ? String(patch.front).trim() : card.front,
    back: patch.back !== undefined ? String(patch.back).trim() : card.back,
    tags: patch.tags !== undefined ? normalizeTags(patch.tags) : card.tags,
    updatedAt: Date.now(),
  }

  if (nextType === CARD_TYPES.MCQ) {
    const choices =
      patch.choices !== undefined
        ? normalizeChoices(patch.choices)
        : normalizeChoices(card.choices || [])
    let correctIndex =
      patch.correctIndex !== undefined ? Number(patch.correctIndex) : Number(card.correctIndex)
    if (!Number.isFinite(correctIndex) || correctIndex < 0 || correctIndex >= choices.length) {
      correctIndex = 0
    }
    updated.choices = choices
    updated.correctIndex = correctIndex
    updated.back = choices[correctIndex] || updated.back
    delete updated.acceptedAnswers
  } else if (nextType === CARD_TYPES.FILL) {
    delete updated.choices
    delete updated.correctIndex
    updated.acceptedAnswers = normalizeAcceptedAnswers(
      patch.acceptedAnswers !== undefined ? patch.acceptedAnswers : card.acceptedAnswers,
      updated.back,
    )
  } else {
    delete updated.choices
    delete updated.correctIndex
    delete updated.acceptedAnswers
  }

  await db.transaction('rw', db.cards, db.decks, async () => {
    await db.cards.put(updated)
    await touchDeck(card.deckId)
  })
  return updated
}

export async function deleteCard(cardId) {
  const card = await db.cards.get(cardId)
  if (!card) return
  await db.transaction('rw', db.cards, db.srs, db.decks, async () => {
    await db.cards.delete(cardId)
    await db.srs.delete(cardId)
    await touchDeck(card.deckId)
  })
}

export async function getSrsMap(cardIds) {
  if (!cardIds.length) return {}
  const rows = await db.srs.bulkGet(cardIds)
  const map = {}
  cardIds.forEach((id, i) => {
    map[id] = rows[i] || createSrsState(id)
  })
  return map
}

export async function applySessionRatings(results) {
  if (!results.length) return
  await db.transaction('rw', db.srs, async () => {
    for (const result of results) {
      const existing = (await db.srs.get(result.cardId)) || createSrsState(result.cardId)
      const next = applySm2(existing, result.rating)
      await db.srs.put(next)
    }
  })
}

export async function resetSrsForDeck(deckId) {
  const cards = await listCards(deckId)
  if (!cards.length) return
  const fresh = cards.map((c) => createSrsState(c.id))
  await db.srs.bulkPut(fresh)
}

export async function countDueCards(deckId, now = Date.now()) {
  const cards = await listCards(deckId)
  if (!cards.length) return 0
  const srsMap = await getSrsMap(cards.map((c) => c.id))
  return cards.filter((c) => (srsMap[c.id]?.dueAt ?? 0) <= now).length
}

export async function getDeckStats(deckId) {
  const cards = await listCards(deckId)
  const dueCount = cards.length ? await countDueCards(deckId) : 0
  return {
    cardCount: cards.length,
    dueCount,
    tags: collectTags(cards),
  }
}

function collectTags(cards) {
  const set = new Set()
  for (const card of cards) {
    for (const tag of card.tags || []) set.add(tag)
  }
  return [...set].sort()
}

async function touchDeck(deckId) {
  const deck = await db.decks.get(deckId)
  if (!deck) return
  await db.decks.put({ ...deck, updatedAt: Date.now() })
}

import Dexie from 'dexie'

export const db = new Dexie('joerecallr')

db.version(1).stores({
  decks: 'id, updatedAt, name',
  cards: 'id, deckId, updatedAt',
  srs: 'cardId, dueAt',
})

db.version(2).stores({
  decks: 'id, updatedAt, name',
  cards: 'id, deckId, updatedAt',
  srs: 'cardId, dueAt',
  sessions: 'id, deckId, finishedAt, startedAt',
})

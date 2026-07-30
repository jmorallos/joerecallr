import Dexie from 'dexie'

export const db = new Dexie('jiarecallr')

db.version(1).stores({
  decks: 'id, updatedAt, name',
  cards: 'id, deckId, updatedAt',
  srs: 'cardId, dueAt',
})

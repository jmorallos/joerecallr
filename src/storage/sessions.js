import { createId } from '../core/id.js'
import { db } from './db.js'

export async function saveSession(record) {
  const row = {
    id: record.id || createId(),
    deckId: record.deckId,
    mode: record.mode,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt || Date.now(),
    total: record.total || 0,
    gotIt: record.gotIt || 0,
    struggled: record.struggled || 0,
    again: record.again ?? record.struggled ?? 0,
    hard: record.hard || 0,
    good: record.good || 0,
    easy: record.easy || 0,
    skipped: record.skipped || 0,
    timedOut: record.timedOut || 0,
    avgMs: record.avgMs || 0,
    score: record.score ?? record.gotIt ?? 0,
    scoreTotal: record.scoreTotal ?? record.total ?? 0,
    weakCardIds: record.weakCardIds || [],
    goodCardIds: record.goodCardIds || [],
    skippedCardIds: record.skippedCardIds || [],
    endedEarly: Boolean(record.endedEarly),
  }
  await db.sessions.put(row)
  return row
}

export async function listSessionsByDeck(deckId, limit = 20) {
  const rows = await db.sessions.where('deckId').equals(deckId).toArray()
  return rows
    .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0))
    .slice(0, limit)
}

export async function getSession(sessionId) {
  if (!sessionId) return null
  return db.sessions.get(sessionId)
}

export async function getLatestSession(deckId) {
  const rows = await listSessionsByDeck(deckId, 1)
  return rows[0] || null
}

export async function clearSessionsForDeck(deckId) {
  await db.sessions.where('deckId').equals(deckId).delete()
}

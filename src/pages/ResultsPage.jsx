import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../components/BackButton.jsx'
import { summarizeSession, toSessionRecord } from '../core/sessionEngine.js'
import { applySessionRatings, getDeck } from '../storage/decks.js'
import { saveSession } from '../storage/sessions.js'
import { formatDuration } from '../utils/format.js'

const appliedSessionKeys = new Set()

export function ResultsPage() {
  const { deckId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [deck, setDeck] = useState(null)
  const [saved, setSaved] = useState(false)
  const session = location.state?.session
  const cards = location.state?.cards || []

  const cardsById = useMemo(
    () => Object.fromEntries(cards.map((c) => [c.id, c])),
    [cards],
  )

  const summary = useMemo(() => {
    if (!session) return null
    return summarizeSession(session, cardsById)
  }, [session, cardsById])

  useEffect(() => {
    getDeck(deckId).then(setDeck)
  }, [deckId])

  useEffect(() => {
    if (!session || !summary || saved) return undefined
    const key = `${deckId}:${session.startedAt}:${(session.results || []).length}:${session.endedEarly ? 'early' : 'full'}`
    if (appliedSessionKeys.has(key)) {
      setSaved(true)
      return undefined
    }
    let cancelled = false
    ;(async () => {
      await applySessionRatings(session.results || [])
      if (summary.total > 0) {
        await saveSession(toSessionRecord(deckId, summary))
      }
      appliedSessionKeys.add(key)
      if (!cancelled) setSaved(true)
    })()
    return () => {
      cancelled = true
    }
  }, [session, summary, saved, deckId])

  if (!session || !summary) {
    return (
      <div className="stack">
        <div className="banner error">No session results to show.</div>
        <Link className="btn" to={deckId ? `/study/${deckId}` : '/'}>
          Start a study session
        </Link>
      </div>
    )
  }

  return (
    <div className="stack">
      <BackButton to={`/decks/${deckId}`} label="Back to deck" />
      <div>
        <h1 className="page-title">Results</h1>
        <p className="page-sub">
          {deck?.name || 'Session complete'}
          {summary.endedEarly ? ' · Ended early' : ''}
        </p>
      </div>

      <div className="stats-grid">
        <div className="stat">
          <strong>{summary.total}</strong>
          <span>Cards</span>
        </div>
        <div className="stat">
          <strong>{summary.gotIt}</strong>
          <span>Got it</span>
        </div>
        <div className="stat">
          <strong>{summary.struggled}</strong>
          <span>Struggled</span>
        </div>
        <div className="stat">
          <strong>{formatDuration(summary.avgMs)}</strong>
          <span>Avg time</span>
        </div>
      </div>

      <p className="meta">
        Skipped {summary.skipped}
        {summary.timedOut > 0 ? ` · Timed out ${summary.timedOut}` : ''}
        {saved ? ' · Schedule & history saved' : ' · Saving…'}
      </p>

      <section className="panel stack">
        <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
          Weak cards
        </h2>
        {summary.weakCards.length === 0 ? (
          <p className="muted">None — nice work.</p>
        ) : (
          <ul className="card-list">
            {summary.weakCards.map((card) => (
              <li key={card.id} className="card-item weak">
                <h3>{card.front}</h3>
                <p>{card.back}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="action-stack">
        <button
          type="button"
          className="btn"
          onClick={() => navigate(`/study/${deckId}`)}
        >
          Study again
        </button>
        {summary.weakCardIds.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              navigate(`/study/${deckId}`, {
                state: { weakCardIds: summary.weakCardIds },
              })
            }
          >
            Review weak cards
          </button>
        )}
        <Link className="btn btn-secondary" to={`/decks/${deckId}/stats`}>
          Deck stats
        </Link>
        <Link className="btn btn-secondary" to={`/decks/${deckId}`}>
          Edit deck
        </Link>
        <Link className="btn btn-ghost" to="/">
          Home
        </Link>
      </div>
    </div>
  )
}

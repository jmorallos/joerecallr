import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../components/BackButton.jsx'
import { getDeck, listCards } from '../storage/decks.js'
import { getLatestSession, getSession } from '../storage/sessions.js'
import { formatDuration } from '../utils/format.js'

function buildViewModel(record, cardsById) {
  if (!record) return null
  const weakCardIds = record.weakCardIds || []
  const weakCards = weakCardIds.map((id) => cardsById[id]).filter(Boolean)
  const again = record.again ?? record.struggled ?? 0
  const hard = record.hard || 0
  const good = record.good || 0
  const easy = record.easy || 0
  const gotIt = record.gotIt || good + easy
  const struggled = record.struggled ?? again
  return {
    total: record.total || 0,
    gotIt,
    struggled,
    again,
    hard,
    good,
    easy,
    skipped: record.skipped || 0,
    timedOut: record.timedOut || 0,
    avgMs: record.avgMs || 0,
    weakCards,
    weakCardIds,
    endedEarly: Boolean(record.endedEarly),
  }
}

export function ResultsPage() {
  const { deckId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [deck, setDeck] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const d = await getDeck(deckId)
        if (cancelled) return
        setDeck(d)

        const hasNavState = Boolean(location.state) && 'sessionId' in location.state
        const sessionId = location.state?.sessionId

        let record = null
        if (hasNavState) {
          if (!sessionId) {
            if (!cancelled) {
              setSummary(null)
              setError('No cards were rated in that session.')
            }
            return
          }
          record = await getSession(sessionId)
        } else {
          record = await getLatestSession(deckId)
        }

        if (!record || record.deckId !== deckId) {
          if (!cancelled) {
            setSummary(null)
            setError('No session results to show.')
          }
          return
        }

        const cards = await listCards(deckId)
        const cardsById = Object.fromEntries(cards.map((c) => [c.id, c]))
        if (!cancelled) setSummary(buildViewModel(record, cardsById))
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Failed to load results')
          setSummary(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [deckId, location.state])

  if (loading) return <p className="muted">Loading results…</p>

  if (!summary) {
    return (
      <div className="stack">
        <div className="banner error">{error || 'No session results to show.'}</div>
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
          <span>Good + Easy</span>
        </div>
        <div className="stat">
          <strong>{summary.again}</strong>
          <span>Again</span>
        </div>
        <div className="stat">
          <strong>{formatDuration(summary.avgMs)}</strong>
          <span>Avg time</span>
        </div>
      </div>

      <p className="meta">
        Hard {summary.hard} · Skipped {summary.skipped}
        {summary.timedOut > 0 ? ` · Timed out ${summary.timedOut}` : ''}
        {' · Schedule & history saved'}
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

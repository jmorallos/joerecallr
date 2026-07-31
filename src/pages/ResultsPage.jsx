import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../components/BackButton.jsx'
import { getDeck, listCards } from '../storage/decks.js'
import { getLatestSession, getSession } from '../storage/sessions.js'
import { formatDuration } from '../utils/format.js'

const VIEWS = [
  { id: 'weak', label: 'Weak', empty: 'None — nice work.' },
  { id: 'good', label: 'Good', empty: 'No good cards this session.' },
  { id: 'skipped', label: 'Skipped', empty: 'Nothing skipped.' },
]

function buildViewModel(record, cardsById) {
  if (!record) return null
  const weakCardIds = record.weakCardIds || []
  const goodCardIds = record.goodCardIds || []
  const skippedCardIds = record.skippedCardIds || []
  const again = record.again ?? record.struggled ?? 0
  const hard = record.hard || 0
  const good = record.good || 0
  const easy = record.easy || 0
  const gotIt = record.gotIt || good + easy
  const struggled = record.struggled ?? again
  const score = record.score ?? gotIt
  const scoreTotal = record.scoreTotal ?? record.total ?? 0
  return {
    total: record.total || 0,
    gotIt,
    struggled,
    again,
    hard,
    good,
    easy,
    score,
    scoreTotal,
    skipped: record.skipped || 0,
    timedOut: record.timedOut || 0,
    avgMs: record.avgMs || 0,
    weakCards: weakCardIds.map((id) => cardsById[id]).filter(Boolean),
    weakCardIds,
    goodCards: goodCardIds.map((id) => cardsById[id]).filter(Boolean),
    goodCardIds,
    skippedCards: skippedCardIds.map((id) => cardsById[id]).filter(Boolean),
    skippedCardIds,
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
  const [cardView, setCardView] = useState('weak')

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
        if (!cancelled) {
          const model = buildViewModel(record, cardsById)
          setSummary(model)
          // Default to first non-empty bucket
          if (model.weakCards.length) setCardView('weak')
          else if (model.goodCards.length) setCardView('good')
          else if (model.skippedCards.length) setCardView('skipped')
          else setCardView('weak')
        }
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

  const activeView = useMemo(() => {
    if (!summary) return null
    if (cardView === 'good') {
      return {
        ...VIEWS.find((v) => v.id === 'good'),
        cards: summary.goodCards,
        cardIds: summary.goodCardIds,
        reviewLabel: 'Restudy good cards',
      }
    }
    if (cardView === 'skipped') {
      return {
        ...VIEWS.find((v) => v.id === 'skipped'),
        cards: summary.skippedCards,
        cardIds: summary.skippedCardIds,
        reviewLabel: 'Restudy skipped cards',
      }
    }
    return {
      ...VIEWS.find((v) => v.id === 'weak'),
      cards: summary.weakCards,
      cardIds: summary.weakCardIds,
      reviewLabel: 'Review weak cards',
    }
  }, [summary, cardView])

  if (loading) {
    return (
      <div className="stack">
        <BackButton to={`/decks/${deckId}`} label="Back to deck" />
        <div>
          <h1 className="page-title">Results</h1>
          <p className="page-sub muted loading-line">Loading results…</p>
        </div>
      </div>
    )
  }

  if (!summary) {
    return (
      <div className="stack">
        <BackButton to={`/decks/${deckId}`} label="Back to deck" />
        <div className="banner error">{error || 'No session results to show.'}</div>
        <Link className="btn" to={deckId ? `/study/${deckId}` : '/'}>
          Start a study session
        </Link>
      </div>
    )
  }

  const viewCounts = {
    weak: summary.weakCards.length,
    good: summary.goodCards.length,
    skipped: summary.skippedCards.length,
  }

  return (
    <div className="stack">
      <BackButton to={`/decks/${deckId}`} label="Back to deck" />
      <div className="stage-transition">
        <h1 className="page-title">Results</h1>
        <p className="page-sub">
          {deck?.name || 'Session complete'}
          {summary.endedEarly ? ' · Ended early' : ''}
        </p>
      </div>

      <div className="stats-grid stage-transition">
        <div className="stat">
          <strong>
            {summary.score} / {summary.scoreTotal}
          </strong>
          <span>Score</span>
        </div>
        <button
          type="button"
          className={`stat stat-button${cardView === 'good' ? ' active' : ''}`}
          onClick={() => setCardView('good')}
        >
          <strong>{summary.good || summary.gotIt}</strong>
          <span>Good</span>
        </button>
        <button
          type="button"
          className={`stat stat-button${cardView === 'weak' ? ' active' : ''}`}
          onClick={() => setCardView('weak')}
        >
          <strong>{summary.weakCards.length}</strong>
          <span>Weak</span>
        </button>
        <button
          type="button"
          className={`stat stat-button${cardView === 'skipped' ? ' active' : ''}`}
          onClick={() => setCardView('skipped')}
        >
          <strong>{summary.skipped}</strong>
          <span>Skipped</span>
        </button>
      </div>

      <p className="meta">
        Again {summary.again} · Hard {summary.hard}
        {summary.timedOut > 0 ? ` · Timed out ${summary.timedOut}` : ''}
        {' · Avg '}
        {formatDuration(summary.avgMs)}
        {' · Schedule saved'}
      </p>

      <section className="panel stack">
        <div className="field">
          <span className="field-label" id="results-view-label">
            Cards
          </span>
          <div
            className="choice-grid choice-grid-3"
            role="tablist"
            aria-labelledby="results-view-label"
          >
            {VIEWS.map((view) => (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={cardView === view.id}
                className={`choice-chip${cardView === view.id ? ' active' : ''}`}
                onClick={() => setCardView(view.id)}
              >
                {view.label} ({viewCounts[view.id]})
              </button>
            ))}
          </div>
        </div>

        <h2 className="section-heading" style={{ margin: 0 }}>
          {activeView.label} cards
        </h2>
        {activeView.cards.length === 0 ? (
          <p className="muted">{activeView.empty}</p>
        ) : (
          <ul className="card-list stage-transition" key={cardView}>
            {activeView.cards.map((card) => (
              <li
                key={card.id}
                className={`card-item${cardView === 'weak' ? ' weak' : ''}`}
              >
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
        {activeView.cardIds.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              navigate(`/study/${deckId}`, {
                state: { cardIds: activeView.cardIds },
              })
            }
          >
            {activeView.reviewLabel}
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

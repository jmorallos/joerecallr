import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BackButton } from '../components/BackButton.jsx'
import { aggregateSessionStats } from '../core/sessionEngine.js'
import { useConfirm } from '../hooks/useConfirm.jsx'
import { getDeck, resetSrsForDeck } from '../storage/decks.js'
import { clearSessionsForDeck, listSessionsByDeck } from '../storage/sessions.js'
import { formatDuration, formatShortDateTime } from '../utils/format.js'

export function DeckStatsPage() {
  const { deckId } = useParams()
  const [confirm, confirmDialog] = useConfirm()
  const [deck, setDeck] = useState(null)
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const refresh = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true)
    const d = await getDeck(deckId)
    setDeck(d || null)
    if (d) {
      setSessions(await listSessionsByDeck(deckId, 20))
    } else {
      setSessions([])
    }
    if (!quiet) setLoading(false)
  }, [deckId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const aggregates = useMemo(() => aggregateSessionStats(sessions), [sessions])

  async function handleClearHistory() {
    const ok = await confirm({
      title: 'Clear study history?',
      message: 'Clear study history for this deck? Spaced-repetition schedules will stay.',
      confirmLabel: 'Clear history',
      danger: true,
    })
    if (!ok) return
    await clearSessionsForDeck(deckId)
    setMessage('Study history cleared.')
    await refresh({ quiet: true })
  }

  async function handleResetSrs() {
    const ok = await confirm({
      title: 'Reset spaced repetition?',
      message:
        'Reset spaced repetition for this deck? All cards will be due now. History is kept.',
      confirmLabel: 'Reset SRS',
      danger: true,
    })
    if (!ok) return
    await resetSrsForDeck(deckId)
    setMessage('Spaced repetition reset. All cards are due now.')
  }

  if (loading) {
    return (
      <div className="stack">
        <p className="muted loading-line">Loading…</p>
      </div>
    )
  }

  if (!deck) {
    return (
      <div className="stack">
        <div className="banner error">Deck not found</div>
        <BackButton to="/" label="Back to decks" />
      </div>
    )
  }

  return (
    <div className="stack">
      {confirmDialog}
      {message && <div className="banner">{message}</div>}

      <div className="stats-grid stage-transition">
        <div className="stat">
          <strong>{aggregates.sessionCount}</strong>
          <span>Sessions</span>
        </div>
        <div className="stat">
          <strong>{aggregates.cardsReviewed}</strong>
          <span>Cards reviewed</span>
        </div>
        <div className="stat">
          <strong>{aggregates.gotItPercent}%</strong>
          <span>Good</span>
        </div>
        <div className="stat">
          <strong>{formatDuration(aggregates.avgMs)}</strong>
          <span>Avg time</span>
        </div>
      </div>

      <p className="meta">
        {aggregates.lastStudiedAt
          ? `Last studied ${formatShortDateTime(aggregates.lastStudiedAt)}`
          : 'No sessions yet'}
        {aggregates.struggled > 0 ? ` · Again ${aggregates.struggled}` : ''}
        {aggregates.hard > 0 ? ` · Hard ${aggregates.hard}` : ''}
        {aggregates.skipped > 0 ? ` · Skipped ${aggregates.skipped}` : ''}
      </p>

      <section className="panel stack">
        <h2 className="section-heading">Recent sessions</h2>
        {sessions.length === 0 ? (
          <p className="muted">Finish or end a study session to see history here.</p>
        ) : (
          <ul className="session-list">
            {sessions.map((s) => (
              <li key={s.id} className="session-item">
                <div className="session-item-main">
                  <strong>{formatShortDateTime(s.finishedAt)}</strong>
                  <span className="meta">
                    {s.mode}
                    {s.endedEarly ? ' · early end' : ''}
                  </span>
                </div>
                <p className="meta">
                  {s.total} cards · {s.gotIt || 0} good · {s.struggled || 0} again ·{' '}
                  {formatDuration(s.avgMs)} avg
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel stack">
        <h2 className="section-heading">Reset</h2>
        <p className="field-hint">
          Clear history removes session logs only. Reset SRS makes every card due again.
        </p>
        <div className="action-stack">
          <button type="button" className="btn btn-secondary" onClick={handleClearHistory}>
            Clear study history
          </button>
          <button type="button" className="btn btn-danger" onClick={handleResetSrs}>
            Reset spaced repetition
          </button>
        </div>
      </section>

      <Link className="btn" to={`/study/${deckId}`}>
        Study
      </Link>
    </div>
  )
}

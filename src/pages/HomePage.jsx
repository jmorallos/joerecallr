import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DeckOverflowMenu } from '../components/DeckOverflowMenu.jsx'
import {
  downloadDeckJson,
  exportDeckBundle,
  importDeckBundle,
} from '../storage/backup.js'
import { createAndSaveDeck, deleteDeck, getDeckStats, listDecks } from '../storage/decks.js'

export function HomePage() {
  const navigate = useNavigate()
  const importRef = useRef(null)
  const [decks, setDecks] = useState([])
  const [stats, setStats] = useState({})
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const list = await listDecks()
      setDecks(list)
      const nextStats = {}
      await Promise.all(
        list.map(async (deck) => {
          nextStats[deck.id] = await getDeckStats(deck.id)
        }),
      )
      setStats(nextStats)
    } catch (err) {
      setError(err.message || 'Failed to load decks')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    const deck = await createAndSaveDeck(name)
    setName('')
    navigate(`/decks/${deck.id}`)
  }

  async function handleDelete(deck) {
    if (!window.confirm(`Delete “${deck.name}” and all its cards?`)) return
    await deleteDeck(deck.id)
    await refresh()
  }

  async function handleExport(deck) {
    try {
      const bundle = await exportDeckBundle(deck.id, { includeSrs: true })
      downloadDeckJson(bundle)
      setMessage(`Exported “${deck.name}”.`)
    } catch (err) {
      setError(err.message || 'Export failed')
    }
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const { deck, cardCount } = await importDeckBundle(text)
      setMessage(`Imported “${deck.name}” (${cardCount} cards).`)
      await refresh()
      navigate(`/decks/${deck.id}`)
    } catch (err) {
      setError(err.message || 'Import failed')
    }
  }

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Decks</h1>
        <p className="page-sub">Save decks, tag cards, and study with pressure or pacing.</p>
      </div>

      <form className="panel stack" onSubmit={handleCreate}>
        <div className="field">
          <label htmlFor="new-deck">New deck name</label>
          <input
            id="new-deck"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Organic chemistry"
            required
          />
        </div>
        <div className="action-stack">
          <button className="btn mobile-full" type="submit">
            Create deck
          </button>
          <button
            className="btn btn-secondary mobile-full"
            type="button"
            onClick={() => importRef.current?.click()}
          >
            Import JSON
          </button>
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={handleImportFile}
        />
      </form>

      {error && <div className="banner error">{error}</div>}
      {message && <div className="banner">{message}</div>}
      {loading && <p className="muted">Loading…</p>}

      {!loading && decks.length === 0 && (
        <div className="panel empty">
          <p>No decks yet. Create one or generate cards from notes.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link className="btn" to="/notes">
              Start from notes
            </Link>
            <Link className="btn btn-secondary" to="/guide">
              How to use
            </Link>
          </div>
        </div>
      )}

      <ul className="deck-list">
        {decks.map((deck) => {
          const s = stats[deck.id] || { cardCount: 0, dueCount: 0 }
          return (
            <li
              key={deck.id}
              className="deck-item deck-item-clickable"
              onClick={(e) => {
                if (e.target.closest('a, button, .overflow-menu')) return
                navigate(`/decks/${deck.id}`)
              }}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(`/decks/${deck.id}`)
                }
              }}
              role="link"
              tabIndex={0}
              aria-label={`View deck ${deck.name}`}
            >
              <div className="deck-item-main">
                <div className="deck-item-text">
                  <h2>{deck.name}</h2>
                  <p className="meta">
                    {s.cardCount} cards · {s.dueCount} due
                    {s.dueCount > 0 ? ' · Due now' : ''}
                  </p>
                </div>
                <DeckOverflowMenu
                  deckId={deck.id}
                  onDelete={() => handleDelete(deck)}
                  onExport={() => handleExport(deck)}
                />
              </div>
              <Link className="btn deck-actions-primary" to={`/study/${deck.id}`}>
                Study
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

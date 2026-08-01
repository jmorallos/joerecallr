import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DeckOverflowMenu } from '../components/DeckOverflowMenu.jsx'
import { useConfirm } from '../hooks/useConfirm.jsx'
import {
  downloadDeckJson,
  exportDeckBundle,
  exportLibraryBundle,
  importDeckBundle,
  importLibraryBundle,
} from '../storage/backup.js'
import { createAndSaveDeck, deleteDeck, getDeckStats, listDecks } from '../storage/decks.js'

export function HomePage() {
  const navigate = useNavigate()
  const importRef = useRef(null)
  const [confirm, confirmDialog] = useConfirm()
  const [decks, setDecks] = useState([])
  const [stats, setStats] = useState({})
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [importMode, setImportMode] = useState('create')

  async function refresh({ quiet = false } = {}) {
    if (!quiet) setLoading(true)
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
      if (!quiet) setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  async function handleCreate(e) {
    e.preventDefault()
    const deck = await createAndSaveDeck(name)
    setName('')
    navigate(`/decks/${deck.id}`, {})
  }

  async function handleDelete(deck) {
    const ok = await confirm({
      title: 'Delete deck?',
      message: `Delete “${deck.name}” and all its cards? This cannot be undone.`,
      confirmLabel: 'Delete deck',
      danger: true,
    })
    if (!ok) return
    await deleteDeck(deck.id)
    await refresh({ quiet: true })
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

  async function handleExportLibrary() {
    try {
      const bundle = await exportLibraryBundle({
        includeSrs: true,
        includeSessions: true,
      })
      downloadDeckJson(bundle)
      setMessage(`Exported library (${bundle.decks.length} decks).`)
    } catch (err) {
      setError(err.message || 'Library export failed')
    }
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (importMode === 'replace') {
        const ok = await confirm({
          title: 'Replace matching decks?',
          message:
            'Replace existing decks that share the same name? Matching decks will be deleted and recreated from the file.',
          confirmLabel: 'Replace',
          danger: true,
        })
        if (!ok) return
      }

      if (parsed.kind === 'library' || Array.isArray(parsed.decks)) {
        const result = await importLibraryBundle(text, { mode: importMode })
        setMessage(
          `Imported library: ${result.deckCount} decks, ${result.cardCount} cards.`,
        )
        await refresh({ quiet: true })
        if (result.decks[0]) {
          navigate(`/decks/${result.decks[0].deck.id}`, {})
        }
      } else {
        const { deck, cardCount } = await importDeckBundle(text, { mode: importMode })
        setMessage(`Imported “${deck.name}” (${cardCount} cards).`)
        await refresh({ quiet: true })
        navigate(`/decks/${deck.id}`, {})
      }
    } catch (err) {
      setError(err.message || 'Import failed')
    }
  }

  return (
    <div className="stack">
      {confirmDialog}
      <form className="panel stack" onSubmit={handleCreate}>
        <div className="field">
          <label htmlFor="new-deck">New deck name</label>
          <input
            id="new-deck"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. React hooks"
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
            onClick={handleExportLibrary}
            disabled={decks.length === 0}
          >
            Export library
          </button>
        </div>
        <div className="field">
          <span className="field-label" id="import-mode-label">
            Import
          </span>
          <div className="choice-grid" role="radiogroup" aria-labelledby="import-mode-label">
            <button
              type="button"
              role="radio"
              aria-checked={importMode === 'create'}
              className={`choice-chip${importMode === 'create' ? ' active' : ''}`}
              onClick={() => setImportMode('create')}
            >
              As new decks
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={importMode === 'replace'}
              className={`choice-chip${importMode === 'replace' ? ' active' : ''}`}
              onClick={() => setImportMode('replace')}
            >
              Replace by name
            </button>
          </div>
          <p className="field-hint">
            {importMode === 'replace'
              ? 'Matching deck names are deleted and replaced from the file.'
              : 'Always creates new decks (never overwrites).'}
          </p>
        </div>
        <button
          className="btn btn-secondary mobile-full"
          type="button"
          onClick={() => importRef.current?.click()}
        >
          Import JSON
        </button>
        <div className="file-hitbox" aria-hidden="true">
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            tabIndex={-1}
            onChange={handleImportFile}
          />
        </div>
      </form>

      {error && <div className="banner error">{error}</div>}
      {message && <div className="banner">{message}</div>}

      {loading ? (
        <p className="muted loading-line">Loading decks…</p>
      ) : (
        <div className="stage-transition" key={decks.length ? 'decks' : 'empty'}>
          {decks.length === 0 ? (
            <div className="panel empty">
              <p>
                No decks yet. Create one for a library or topic, or generate cards from docs and
                snippets.
              </p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <Link className="btn" to="/notes">
                  Start from notes
                </Link>
                <Link className="btn btn-secondary" to="/guide">
                  How to use
                </Link>
              </div>
            </div>
          ) : (
            <ul className="deck-list">
              {decks.map((deck) => {
                const s = stats[deck.id] || { cardCount: 0, dueCount: 0 }
                return (
                  <li
                    key={deck.id}
                    className="deck-item deck-item-clickable"
                    onClick={(e) => {
                      if (e.target.closest('a, button, .overflow-menu')) return
                      navigate(`/decks/${deck.id}`, {})
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/decks/${deck.id}`, {})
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
                    <Link
                      className="btn deck-actions-primary"
                      to={`/study/${deck.id}`}
                    >
                      Study
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

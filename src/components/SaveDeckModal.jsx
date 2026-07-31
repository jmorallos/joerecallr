import { useEffect, useMemo, useState } from 'react'
import { Modal } from './Modal.jsx'

/**
 * Choose new deck (name) or add to an existing deck before saving cards.
 */
export function SaveDeckModal({
  open,
  cardCount,
  decks,
  initialMode = 'new',
  initialDeckId = '',
  suggestedName = '',
  onClose,
  onConfirm,
  saving = false,
}) {
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState(suggestedName)
  const [deckId, setDeckId] = useState(initialDeckId)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setMode(initialMode)
    setName(suggestedName)
    setDeckId(initialDeckId || decks[0]?.id || '')
    setError('')
  }, [open, initialMode, initialDeckId, suggestedName, decks])

  const selectedDeck = useMemo(
    () => decks.find((d) => d.id === deckId) || null,
    [decks, deckId],
  )

  const nameClash = useMemo(() => {
    if (mode !== 'new') return null
    const trimmed = name.trim().toLowerCase()
    if (!trimmed) return null
    return decks.find((d) => d.name.trim().toLowerCase() === trimmed) || null
  }, [mode, name, decks])

  function submit() {
    if (mode === 'new') {
      const trimmed = name.trim()
      if (!trimmed) {
        setError('Enter a deck name.')
        return
      }
      if (nameClash) {
        setError(
          `“${nameClash.name}” already exists. Pick a different name, or switch to Existing deck.`,
        )
        return
      }
      onConfirm?.({ mode: 'new', name: trimmed })
      return
    }
    if (!deckId) {
      setError('Choose a deck.')
      return
    }
    onConfirm?.({ mode: 'existing', deckId, deckName: selectedDeck?.name || '' })
  }

  return (
    <Modal open={open} title="Save cards" onClose={onClose} closeOnBackdrop={!saving}>
      <p className="muted" style={{ marginTop: 0 }}>
        Saving {cardCount} {cardCount === 1 ? 'card' : 'cards'}. Choose a destination.
      </p>

      <div className="save-dest-options" role="radiogroup" aria-label="Save destination">
        <label className={`save-dest-option${mode === 'new' ? ' active' : ''}`}>
          <input
            type="radio"
            name="save-dest"
            checked={mode === 'new'}
            disabled={saving}
            onChange={() => {
              setMode('new')
              setError('')
            }}
          />
          <span>
            <strong>New deck</strong>
            <span className="save-dest-copy">Create a deck and add these cards</span>
          </span>
        </label>
        <label
          className={`save-dest-option${mode === 'existing' ? ' active' : ''}${decks.length === 0 ? ' disabled' : ''}`}
        >
          <input
            type="radio"
            name="save-dest"
            checked={mode === 'existing'}
            disabled={saving || decks.length === 0}
            onChange={() => {
              setMode('existing')
              setError('')
            }}
          />
          <span>
            <strong>Existing deck</strong>
            <span className="save-dest-copy">
              {decks.length === 0
                ? 'No decks yet — create a new one'
                : 'Add cards into a deck you already have'}
            </span>
          </span>
        </label>
      </div>

      {mode === 'new' ? (
        <div className="field">
          <label htmlFor="save-deck-name">Deck name</label>
          <input
            id="save-deck-name"
            value={name}
            disabled={saving}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submit()
              }
            }}
            placeholder="e.g. Python basics"
            autoComplete="off"
          />
          {nameClash ? (
            <p className="field-hint save-dest-warn">
              A deck named “{nameClash.name}” already exists.{' '}
              <button
                type="button"
                className="text-link-btn"
                disabled={saving}
                onClick={() => {
                  setMode('existing')
                  setDeckId(nameClash.id)
                  setError('')
                }}
              >
                Add to that deck instead
              </button>
            </p>
          ) : (
            <p className="field-hint">Pick a clear name so this doesn’t mix with another topic.</p>
          )}
        </div>
      ) : (
        <div className="field">
          <label htmlFor="save-existing-deck">Deck</label>
          <select
            id="save-existing-deck"
            value={deckId}
            disabled={saving || decks.length === 0}
            onChange={(e) => {
              setDeckId(e.target.value)
              setError('')
            }}
          >
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          {selectedDeck ? (
            <p className="field-hint save-dest-warn">
              Cards will be added to “{selectedDeck.name}” — existing cards stay.
            </p>
          ) : null}
        </div>
      )}

      {error ? <div className="banner error">{error}</div> : null}

      <div className="action-stack">
        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="button" className="btn" onClick={submit} disabled={saving}>
          {saving
            ? 'Saving…'
            : mode === 'new'
              ? `Create & save ${cardCount}`
              : `Add to deck`}
        </button>
      </div>
    </Modal>
  )
}

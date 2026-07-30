import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EditableTitle } from '../components/EditableTitle.jsx'
import { Modal } from '../components/Modal.jsx'
import { OverflowMenu } from '../components/OverflowMenu.jsx'
import { ScrollToTopButton } from '../components/ScrollToTopButton.jsx'
import {
  addCard,
  deleteCard,
  getDeck,
  listCards,
  renameDeck,
  updateCard,
} from '../storage/decks.js'

export function DeckEditorPage() {
  const { deckId } = useParams()
  const navigate = useNavigate()
  const [deck, setDeck] = useState(null)
  const [cards, setCards] = useState([])
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [tags, setTags] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const d = await getDeck(deckId)
      if (!d) {
        setError('Deck not found')
        setDeck(null)
        setCards([])
        return
      }
      setDeck(d)
      setCards(await listCards(deckId))
    } catch (err) {
      setError(err.message || 'Failed to load deck')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [deckId])

  const allTags = useMemo(() => {
    const set = new Set()
    cards.forEach((c) => (c.tags || []).forEach((t) => set.add(t)))
    return [...set].sort()
  }, [cards])

  async function handleRename(nextName) {
    const updated = await renameDeck(deckId, nextName)
    setDeck(updated)
  }

  function openAddModal() {
    setEditingId(null)
    setFront('')
    setBack('')
    setTags('')
    setModalOpen(true)
  }

  function startEdit(card) {
    setEditingId(card.id)
    setFront(card.front)
    setBack(card.back)
    setTags((card.tags || []).join(', '))
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditingId(null)
    setFront('')
    setBack('')
    setTags('')
  }

  async function handleSaveCard(e) {
    e.preventDefault()
    if (editingId) {
      await updateCard(editingId, { front, back, tags })
    } else {
      await addCard(deckId, { front, back, tags })
    }
    closeModal()
    await refresh()
  }

  async function handleDeleteCard(card) {
    if (!window.confirm('Delete this card?')) return
    await deleteCard(card.id)
    if (editingId === card.id) closeModal()
    await refresh()
  }

  if (loading) return <p className="muted">Loading…</p>
  if (!deck) {
    return (
      <div className="stack">
        <div className="banner error">{error || 'Deck not found'}</div>
        <Link className="btn btn-secondary" to="/">
          Back to decks
        </Link>
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="deck-view-header">
        <div className="deck-view-heading">
          <EditableTitle value={deck.name} onSave={handleRename} />
          <p className="page-sub">{cards.length} cards</p>
        </div>
      </div>

      <div className="row cards-toolbar">
        <h2 className="section-heading">Cards</h2>
        <div className="cards-toolbar-actions">
          <button type="button" className="btn btn-secondary" onClick={openAddModal}>
            + Add card
          </button>
          <Link className="btn" to={`/study/${deckId}`}>
            Study
          </Link>
        </div>
      </div>

      <ul className="card-list">
        {cards.map((card) => (
          <li key={card.id} className="card-item">
            <div className="card-item-main">
              <div className="card-item-text">
                <h3>{card.front}</h3>
                <p>{card.back}</p>
                {(card.tags || []).length > 0 && (
                  <div className="tag-row" style={{ marginTop: '0.55rem' }}>
                    {card.tags.map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <OverflowMenu
                label="Card options"
                items={[
                  {
                    id: 'edit',
                    label: 'Edit',
                    onClick: () => startEdit(card),
                  },
                  {
                    id: 'delete',
                    label: 'Delete',
                    danger: true,
                    onClick: () => handleDeleteCard(card),
                  },
                ]}
              />
            </div>
          </li>
        ))}
      </ul>

      {cards.length === 0 && (
        <div className="panel empty">
          <p>No cards yet. Add some manually or generate from notes.</p>
          <div className="action-stack" style={{ marginTop: '0.75rem' }}>
            <button type="button" className="btn" onClick={openAddModal}>
              + Add card
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/notes', { state: { deckId } })}
            >
              Generate from notes
            </button>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingId ? 'Edit card' : 'Add card'}
        onClose={closeModal}
      >
        <form className="stack" onSubmit={handleSaveCard}>
          <div className="field">
            <label htmlFor="front">Front</label>
            <textarea
              id="front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              required
              style={{ minHeight: 80, maxHeight: '22vh' }}
            />
          </div>
          <div className="field">
            <label htmlFor="back">Back</label>
            <textarea
              id="back"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              required
              style={{ minHeight: 80, maxHeight: '22vh' }}
            />
          </div>
          <div className="field">
            <label htmlFor="tags">Tags (comma-separated)</label>
            <input
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. mitochondria, chapter-3"
            />
          </div>
          {allTags.length > 0 && (
            <div className="tag-row">
              {allTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="tag"
                  onClick={() =>
                    setTags((prev) =>
                      prev
                        ? prev
                            .split(',')
                            .map((x) => x.trim())
                            .filter(Boolean)
                            .includes(t)
                          ? prev
                          : `${prev}, ${t}`
                        : t,
                    )
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          <div className="action-stack">
            <button className="btn" type="submit">
              {editingId ? 'Save changes' : 'Add card'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={closeModal}>
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <ScrollToTopButton />
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EditableTitle } from '../components/EditableTitle.jsx'
import { Modal } from '../components/Modal.jsx'
import { OverflowMenu } from '../components/OverflowMenu.jsx'
import { ScrollToTopButton } from '../components/ScrollToTopButton.jsx'
import { CARD_TYPES, isFill, isMcq } from '../core/models.js'
import {
  addCard,
  deleteCard,
  getDeck,
  getSrsMap,
  listCards,
  renameDeck,
  updateCard,
} from '../storage/decks.js'
import { formatDueLabel } from '../utils/format.js'

const EMPTY_CHOICES = ['', '', '', '']

export function DeckEditorPage() {
  const { deckId } = useParams()
  const navigate = useNavigate()
  const [deck, setDeck] = useState(null)
  const [cards, setCards] = useState([])
  const [srsMap, setSrsMap] = useState({})
  const [search, setSearch] = useState('')
  const [cardType, setCardType] = useState(CARD_TYPES.FLASHCARD)
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [choices, setChoices] = useState([...EMPTY_CHOICES])
  const [correctIndex, setCorrectIndex] = useState(0)
  const [acceptedAnswers, setAcceptedAnswers] = useState('')
  const [tags, setTags] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh({ quiet = false } = {}) {
    if (!quiet) setLoading(true)
    setError('')
    try {
      const d = await getDeck(deckId)
      if (!d) {
        setError('Deck not found')
        setDeck(null)
        setCards([])
        setSrsMap({})
        return
      }
      setDeck(d)
      const list = await listCards(deckId)
      setCards(list)
      setSrsMap(await getSrsMap(list.map((c) => c.id)))
    } catch (err) {
      setError(err.message || 'Failed to load deck')
    } finally {
      if (!quiet) setLoading(false)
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

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return cards
    return cards.filter((card) => {
      const hay = [
        card.front,
        card.back,
        ...(card.tags || []),
        ...(card.choices || []),
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [cards, search])

  async function handleRename(nextName) {
    const updated = await renameDeck(deckId, nextName)
    setDeck(updated)
  }

  function resetFormFields() {
    setCardType(CARD_TYPES.FLASHCARD)
    setFront('')
    setBack('')
    setChoices([...EMPTY_CHOICES])
    setCorrectIndex(0)
    setAcceptedAnswers('')
    setTags('')
    setEditingId(null)
  }

  function openAddModal() {
    resetFormFields()
    setModalOpen(true)
  }

  function startEdit(card) {
    setEditingId(card.id)
    setCardType(
      isMcq(card)
        ? CARD_TYPES.MCQ
        : isFill(card)
          ? CARD_TYPES.FILL
          : CARD_TYPES.FLASHCARD,
    )
    setFront(card.front)
    setBack(card.back)
    if (isMcq(card)) {
      const next = [...EMPTY_CHOICES]
      ;(card.choices || []).forEach((c, i) => {
        if (i < 4) next[i] = c
      })
      setChoices(next)
      setCorrectIndex(Number(card.correctIndex) || 0)
      setAcceptedAnswers('')
    } else {
      setChoices([...EMPTY_CHOICES])
      setCorrectIndex(0)
      setAcceptedAnswers((card.acceptedAnswers || []).join(', '))
    }
    setTags((card.tags || []).join(', '))
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    resetFormFields()
  }

  function updateChoice(i, value) {
    setChoices((prev) => prev.map((c, idx) => (idx === i ? value : c)))
  }

  async function handleSaveCard(e) {
    e.preventDefault()
    if (cardType === CARD_TYPES.MCQ) {
      const cleaned = choices.map((c) => c.trim()).filter(Boolean)
      if (cleaned.length < 2) return
      let idx = correctIndex
      // Map correctIndex from original 4 slots to cleaned array
      const filled = choices.map((c) => c.trim())
      const correctText = filled[correctIndex]
      idx = cleaned.findIndex((c) => c === correctText)
      if (idx < 0) idx = 0

      const draft = {
        type: CARD_TYPES.MCQ,
        front,
        choices: cleaned,
        correctIndex: idx,
        tags,
      }
      if (editingId) await updateCard(editingId, draft)
      else await addCard(deckId, draft)
    } else if (cardType === CARD_TYPES.FILL) {
      const draft = {
        type: CARD_TYPES.FILL,
        front,
        back,
        acceptedAnswers,
        tags,
      }
      if (editingId) await updateCard(editingId, draft)
      else await addCard(deckId, draft)
    } else {
      const draft = { type: CARD_TYPES.FLASHCARD, front, back, tags }
      if (editingId) await updateCard(editingId, draft)
      else await addCard(deckId, draft)
    }
    closeModal()
    await refresh({ quiet: true })
  }

  async function handleDeleteCard(card) {
    if (!window.confirm('Delete this card?')) return
    await deleteCard(card.id)
    if (editingId === card.id) closeModal()
    await refresh({ quiet: true })
  }

  if (loading) {
    return (
      <div className="stack">
        <div className="deck-view-header">
          <div className="deck-view-heading">
            <h1 className="page-title">Deck</h1>
            <p className="page-sub muted loading-line">Loading…</p>
          </div>
        </div>
      </div>
    )
  }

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
      <div className="deck-view-header stage-transition">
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
          <Link className="btn btn-secondary" to={`/decks/${deckId}/stats`}>
            Stats
          </Link>
          <Link className="btn" to={`/study/${deckId}`}>
            Study
          </Link>
        </div>
      </div>

      {cards.length > 0 && (
        <div className="field">
          <label htmlFor="card-search">Search cards</label>
          <input
            id="card-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by front, back, or tag…"
          />
          {search.trim() && (
            <p className="field-hint">
              Showing {filteredCards.length} of {cards.length}
            </p>
          )}
        </div>
      )}

      <ul className="card-list">
        {filteredCards.map((card) => (
          <li key={card.id} className="card-item">
            <div className="card-item-main">
              <div className="card-item-text">
                <div className="tag-row" style={{ marginBottom: '0.35rem' }}>
                  <span className="tag">
                    {isMcq(card) ? 'MCQ' : isFill(card) ? 'Fill-in' : 'Flashcard'}
                  </span>
                  <span className="tag">{formatDueLabel(srsMap[card.id]?.dueAt)}</span>
                </div>
                <h3>{card.front}</h3>
                {isMcq(card) ? (
                  <ol className="mcq-preview-list">
                    {(card.choices || []).map((choice, ci) => (
                      <li
                        key={`${card.id}-${ci}`}
                        className={ci === card.correctIndex ? 'mcq-preview-correct' : undefined}
                      >
                        {choice}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>{card.back}</p>
                )}
                {isFill(card) && (card.acceptedAnswers || []).length > 0 && (
                  <p className="field-hint" style={{ marginTop: '0.35rem' }}>
                    Also: {(card.acceptedAnswers || []).join(' · ')}
                  </p>
                )}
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

      {cards.length > 0 && filteredCards.length === 0 && (
        <p className="muted">No cards match “{search.trim()}”.</p>
      )}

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
            <span className="field-label" id="card-type-label">
              Type
            </span>
            <div className="choice-grid choice-grid-3" role="radiogroup" aria-labelledby="card-type-label">
              <button
                type="button"
                role="radio"
                aria-checked={cardType === CARD_TYPES.FLASHCARD}
                className={`choice-chip${cardType === CARD_TYPES.FLASHCARD ? ' active' : ''}`}
                onClick={() => setCardType(CARD_TYPES.FLASHCARD)}
              >
                Flashcard
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={cardType === CARD_TYPES.MCQ}
                className={`choice-chip${cardType === CARD_TYPES.MCQ ? ' active' : ''}`}
                onClick={() => setCardType(CARD_TYPES.MCQ)}
              >
                Multiple choice
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={cardType === CARD_TYPES.FILL}
                className={`choice-chip${cardType === CARD_TYPES.FILL ? ' active' : ''}`}
                onClick={() => setCardType(CARD_TYPES.FILL)}
              >
                Fill-in
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="front">
              {cardType === CARD_TYPES.MCQ
                ? 'Question'
                : cardType === CARD_TYPES.FILL
                  ? 'Prompt / blank'
                  : 'Front'}
            </label>
            <textarea
              id="front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              required
              placeholder={
                cardType === CARD_TYPES.FILL
                  ? 'e.g. The powerhouse of the cell is the _____'
                  : undefined
              }
              style={{ minHeight: 80, maxHeight: '18vh' }}
            />
          </div>

          {cardType === CARD_TYPES.FLASHCARD || cardType === CARD_TYPES.FILL ? (
            <>
              <div className="field">
                <label htmlFor="back">
                  {cardType === CARD_TYPES.FILL ? 'Answer' : 'Back'}
                </label>
                <textarea
                  id="back"
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  required
                  style={{ minHeight: 80, maxHeight: '18vh' }}
                />
              </div>
              {cardType === CARD_TYPES.FILL && (
                <div className="field">
                  <label htmlFor="accepted">Also accepted (comma-separated)</label>
                  <input
                    id="accepted"
                    value={acceptedAnswers}
                    onChange={(e) => setAcceptedAnswers(e.target.value)}
                    placeholder="optional aliases / spellings"
                  />
                </div>
              )}
            </>
          ) : (
            <div className="stack" style={{ gap: '0.55rem' }}>
              {choices.map((choice, i) => (
                <div className="field" key={`choice-${i}`}>
                  <label htmlFor={`choice-${i}`}>
                    Choice {String.fromCharCode(65 + i)}
                    {correctIndex === i ? ' (correct)' : ''}
                  </label>
                  <div className="mcq-edit-row">
                    <input
                      id={`choice-${i}`}
                      value={choice}
                      onChange={(e) => updateChoice(i, e.target.value)}
                      required={i < 2}
                      placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    />
                    <button
                      type="button"
                      className={`choice-chip${correctIndex === i ? ' active' : ''}`}
                      onClick={() => setCorrectIndex(i)}
                      aria-label={`Mark choice ${String.fromCharCode(65 + i)} as correct`}
                    >
                      ✓
                    </button>
                  </div>
                </div>
              ))}
              <p className="field-hint">Tap ✓ next to the correct answer. At least 2 choices required.</p>
            </div>
          )}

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

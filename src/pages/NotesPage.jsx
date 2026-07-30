import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  buildFlashcardPrompt,
  COVERAGE_MODES,
  suggestCountFromNotes,
} from '../core/promptBuilder.js'
import { parseFlashcardResponse } from '../core/responseParser.js'
import {
  addCardsBulk,
  createAndSaveDeck,
  listDecks,
} from '../storage/decks.js'

export function NotesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [notes, setNotes] = useState('')
  const [topic, setTopic] = useState('')
  const [coverage, setCoverage] = useState(COVERAGE_MODES.AUTO)
  const [response, setResponse] = useState('')
  const [drafts, setDrafts] = useState([])
  const [parseErrors, setParseErrors] = useState([])
  const [decks, setDecks] = useState([])
  const [targetDeckId, setTargetDeckId] = useState(location.state?.deckId || '')
  const [newDeckName, setNewDeckName] = useState('')
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    listDecks().then((list) => {
      setDecks(list)
      if (!targetDeckId && list[0]) setTargetDeckId(list[0].id)
      if (location.state?.deckId) setTargetDeckId(location.state.deckId)
    })
  }, [location.state?.deckId])

  const autoHint = useMemo(() => suggestCountFromNotes(notes), [notes])

  const prompt = useMemo(
    () => (notes.trim() ? buildFlashcardPrompt(notes, { topic, coverage }) : ''),
    [notes, topic, coverage],
  )

  async function copyPrompt() {
    if (!prompt) return
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  function handleParse() {
    const { cards, errors } = parseFlashcardResponse(response)
    setDrafts(cards)
    setParseErrors(errors)
    setMessage(cards.length ? `Parsed ${cards.length} cards.` : '')
  }

  async function ensureDeckId() {
    if (targetDeckId) return targetDeckId
    const name = newDeckName.trim() || topic.trim() || 'Notes deck'
    const deck = await createAndSaveDeck(name)
    setDecks((prev) => [deck, ...prev])
    setTargetDeckId(deck.id)
    return deck.id
  }

  async function saveDrafts() {
    if (!drafts.length) return
    const deckId = await ensureDeckId()
    await addCardsBulk(deckId, drafts)
    setMessage(`Saved ${drafts.length} cards.`)
    navigate(`/decks/${deckId}`)
  }

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Notes → cards</h1>
        <p className="page-sub">
          Build a prompt, paste it into your LLM, then paste the response back to parse cards.
        </p>
      </div>

      <section className="panel stack">
        <div className="field">
          <label htmlFor="topic">Topic (optional)</label>
          <input
            id="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Cell respiration"
          />
        </div>
        <div className="field">
          <span className="field-label" id="coverage-label">
            Coverage
          </span>
          <div
            className="choice-grid"
            role="radiogroup"
            aria-labelledby="coverage-label"
          >
            {[
              { value: COVERAGE_MODES.AUTO, label: 'Auto' },
              { value: COVERAGE_MODES.ESSENTIAL, label: 'Essential' },
              { value: COVERAGE_MODES.BALANCED, label: 'Balanced' },
              { value: COVERAGE_MODES.THOROUGH, label: 'Thorough' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={coverage === opt.value}
                className={`choice-chip${coverage === opt.value ? ' active' : ''}`}
                onClick={() => setCoverage(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="field-hint">
            {coverage === COVERAGE_MODES.AUTO &&
              `Match the notes (soft guide ~${autoHint.min}–${autoHint.max} cards).`}
            {coverage === COVERAGE_MODES.ESSENTIAL && 'Key ideas only (~8–15).'}
            {coverage === COVERAGE_MODES.BALANCED && 'Solid study set (~15–30).'}
            {coverage === COVERAGE_MODES.THOROUGH && 'Deep coverage (~30–60+).'}
          </p>
        </div>
        <div className="field">
          <label htmlFor="notes">Your notes</label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste or type study notes…"
          />
        </div>
        <div className="field">
          <label htmlFor="prompt">Generated prompt</label>
          <textarea id="prompt" value={prompt} readOnly className="notes-prompt-area" />
        </div>
        <button className="btn mobile-full" type="button" onClick={copyPrompt} disabled={!prompt}>
          {copied ? 'Copied!' : 'Copy prompt'}
        </button>
      </section>

      <section className="panel stack">
        <div className="field">
          <label htmlFor="response">Paste LLM response</label>
          <textarea
            id="response"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder='Paste JSON array like [{"front":"...","back":"...","tags":["..."]}]'
          />
        </div>
        <button
          className="btn btn-secondary mobile-full"
          type="button"
          onClick={handleParse}
          disabled={!response.trim()}
        >
          Parse cards
        </button>
        {parseErrors.length > 0 && (
          <div className="banner error">
            {parseErrors.map((err) => (
              <div key={err}>{err}</div>
            ))}
          </div>
        )}
        {message && <div className="banner">{message}</div>}
      </section>

      {drafts.length > 0 && (
        <section className="panel stack">
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
            Preview ({drafts.length})
          </h2>
          <ul className="card-list">
            {drafts.map((card, i) => (
              <li key={`${card.front}-${i}`} className="card-item">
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
              </li>
            ))}
          </ul>

          <div className="field">
            <label htmlFor="target-deck">Save to deck</label>
            <select
              id="target-deck"
              value={targetDeckId}
              onChange={(e) => setTargetDeckId(e.target.value)}
            >
              <option value="">Create new deck…</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          {!targetDeckId && (
            <div className="field">
              <label htmlFor="new-deck-from-notes">New deck name</label>
              <input
                id="new-deck-from-notes"
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder={topic || 'Notes deck'}
              />
            </div>
          )}
          <div className="action-stack">
            <button className="btn" type="button" onClick={saveDrafts}>
              Save cards
            </button>
            <Link className="btn btn-secondary" to="/">
              Cancel
            </Link>
          </div>
        </section>
      )}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ANSWER_STYLES,
  buildFillPrompt,
  buildFlashcardPrompt,
  buildMcqPrompt,
  COVERAGE_MODES,
  suggestCountFromNotes,
} from '../core/promptBuilder.js'
import { parseStudyResponse } from '../core/responseParser.js'
import { CARD_TYPES } from '../core/models.js'
import {
  addCardsBulk,
  createAndSaveDeck,
  listDecks,
} from '../storage/decks.js'

const NOTE_FILE_ACCEPT =
  '.txt,.md,.markdown,.docx,.pdf,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function NotesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const fileInputRef = useRef(null)
  const saveSectionRef = useRef(null)
  const [notes, setNotes] = useState('')
  const [topic, setTopic] = useState('')
  const [format, setFormat] = useState('flashcard')
  const [answerStyle, setAnswerStyle] = useState(ANSWER_STYLES.EXPLAIN)
  const [coverage, setCoverage] = useState(COVERAGE_MODES.AUTO)
  const [response, setResponse] = useState('')
  const [drafts, setDrafts] = useState([])
  const [parseErrors, setParseErrors] = useState([])
  const [decks, setDecks] = useState([])
  const [targetDeckId, setTargetDeckId] = useState(location.state?.deckId || '')
  const [newDeckName, setNewDeckName] = useState('')
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importSource, setImportSource] = useState('')

  useEffect(() => {
    listDecks().then((list) => {
      setDecks(list)
      if (!targetDeckId && list[0]) setTargetDeckId(list[0].id)
      if (location.state?.deckId) setTargetDeckId(location.state.deckId)
    })
  }, [location.state?.deckId])

  useEffect(() => {
    if (!drafts.length) return
    saveSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [drafts])

  const autoHint = useMemo(() => suggestCountFromNotes(notes), [notes])

  const prompt = useMemo(() => {
    if (!notes.trim()) return ''
    const opts = { topic, coverage, answerStyle }
    if (format === 'mcq') return buildMcqPrompt(notes, opts)
    if (format === 'fill') return buildFillPrompt(notes, opts)
    return buildFlashcardPrompt(notes, opts)
  }, [notes, topic, coverage, answerStyle, format])

  async function copyPrompt() {
    if (!prompt) return
    await navigator.clipboard.writeText(prompt)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setImporting(true)
    setImportError('')
    setMessage('')
    try {
      const { extractTextFromFile } = await import('../notes/extractText.js')
      const { text, source } = await extractTextFromFile(file)
      setNotes(text)
      setImportSource(source)
      setMessage(`Imported text from ${source}. Edit if needed, then copy the prompt.`)
    } catch (err) {
      setImportError(err?.message || 'Could not read that file.')
      setImportSource('')
    } finally {
      setImporting(false)
    }
  }

  function handleParse() {
    const { cards, errors, format: resolvedFormat } = parseStudyResponse(response, format)
    if (resolvedFormat && resolvedFormat !== format) setFormat(resolvedFormat)
    setDrafts(cards)
    setParseErrors(errors)
    setMessage(cards.length ? `Parsed ${cards.length} cards.` : '')
  }

  function updateDraft(index, patch) {
    setDrafts((prev) =>
      prev.map((card, i) => {
        if (i !== index) return card
        const next = { ...card, ...patch }
        if (next.type === CARD_TYPES.MCQ && Array.isArray(next.choices)) {
          const idx = Number(next.correctIndex) || 0
          next.back = next.choices[idx] || next.back
        }
        return next
      }),
    )
  }

  function updateDraftChoice(index, choiceIndex, value) {
    setDrafts((prev) =>
      prev.map((card, i) => {
        if (i !== index || card.type !== CARD_TYPES.MCQ) return card
        const choices = [...(card.choices || [])]
        choices[choiceIndex] = value
        const correctIndex = Number(card.correctIndex) || 0
        return {
          ...card,
          choices,
          back: choices[correctIndex] || card.back,
        }
      }),
    )
  }

  function removeDraft(index) {
    setDrafts((prev) => prev.filter((_, i) => i !== index))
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
    const usable = drafts.filter((c) => String(c.front || '').trim())
    if (!usable.length) {
      setMessage('Add at least one card with a front/question before saving.')
      return
    }
    const deckId = await ensureDeckId()
    await addCardsBulk(deckId, usable)
    setMessage(`Saved ${usable.length} cards.`)
    navigate(`/decks/${deckId}`, {})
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
          <span className="field-label" id="format-label">
            Format
          </span>
          <div className="choice-grid choice-grid-3" role="radiogroup" aria-labelledby="format-label">
            <button
              type="button"
              role="radio"
              aria-checked={format === 'flashcard'}
              className={`choice-chip${format === 'flashcard' ? ' active' : ''}`}
              onClick={() => {
                setFormat('flashcard')
                setDrafts([])
                setParseErrors([])
                setMessage('')
              }}
            >
              Flashcards
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={format === 'mcq'}
              className={`choice-chip${format === 'mcq' ? ' active' : ''}`}
              onClick={() => {
                setFormat('mcq')
                setDrafts([])
                setParseErrors([])
                setMessage('')
              }}
            >
              Multiple choice
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={format === 'fill'}
              className={`choice-chip${format === 'fill' ? ' active' : ''}`}
              onClick={() => {
                setFormat('fill')
                setDrafts([])
                setParseErrors([])
                setMessage('')
              }}
            >
              Fill-in
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field-label" id="answer-style-label">
            Answer style
          </span>
          <div
            className="choice-grid"
            role="radiogroup"
            aria-labelledby="answer-style-label"
          >
            <button
              type="button"
              role="radio"
              aria-checked={answerStyle === ANSWER_STYLES.EXPLAIN}
              className={`choice-chip${answerStyle === ANSWER_STYLES.EXPLAIN ? ' active' : ''}`}
              onClick={() => setAnswerStyle(ANSWER_STYLES.EXPLAIN)}
            >
              Explain
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={answerStyle === ANSWER_STYLES.NAME}
              className={`choice-chip${answerStyle === ANSWER_STYLES.NAME ? ' active' : ''}`}
              onClick={() => setAnswerStyle(ANSWER_STYLES.NAME)}
            >
              Name it
            </button>
          </div>
          <p className="field-hint">
            {answerStyle === ANSWER_STYLES.NAME
              ? 'Short answers: terms, names, dates, formulas — not explanations.'
              : 'Understanding prompts: what / why / how with concise explanations.'}
          </p>
        </div>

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
          <div className="notes-tips">
            <p className="notes-tips-title">Tips for better cards</p>
            <ul>
              <li>
                Don’t paste a whole PDF book — copy only the chapter or section you need into
                this box.
              </li>
              <li>One topic per run; set Topic / tags so Study can filter later.</li>
              <li>
                Tell the LLM: “Concept questions only — no authors, publishers, or chapter
                numbers.”
              </li>
              <li>
                Match Format to the prompt you copied (Parse can also detect MCQ vs Q&amp;A
                shape).
              </li>
              <li>
                Edit drafts before Save. More tips in the{' '}
                <Link to="/guide">Guide</Link>.
              </li>
            </ul>
          </div>
          <div className="notes-import-row">
            <div className="file-hitbox" aria-hidden="true">
              <input
                ref={fileInputRef}
                type="file"
                accept={NOTE_FILE_ACCEPT}
                tabIndex={-1}
                onChange={handleImportFile}
              />
            </div>
            <button
              className="btn btn-secondary"
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              {importing ? 'Importing…' : 'Import file'}
            </button>
            <p className="field-hint notes-import-hint">
              .txt, .md, .docx, or .pdf — prefer a short extract, not the full book
              {importSource ? ` · from ${importSource}` : ''}
            </p>
          </div>
          {importError && (
            <div className="banner error" style={{ marginBottom: '0.65rem' }}>
              {importError}
            </div>
          )}
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste, type, or import study notes…"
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
            placeholder={
              format === 'mcq'
                ? 'Paste JSON array with front, choices, correctIndex…'
                : format === 'fill'
                  ? 'Paste JSON array with front, back, optional acceptedAnswers…'
                  : 'Paste JSON array like [{"front":"...","back":"...","tags":["..."]}]'
            }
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
        <section ref={saveSectionRef} className="panel stack">
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
            Save {drafts.length} cards
          </h2>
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

          <div className="draft-preview-header">
            <h3 className="draft-preview-title">Preview</h3>
            <p className="field-hint">Expand to edit or remove a card before saving.</p>
          </div>
          <ul className="card-list draft-preview-list">
            {drafts.map((card, i) => (
              <li key={`draft-${i}`} className="card-item draft-preview-item">
                <details>
                  <summary className="draft-preview-summary">
                    <span className="tag">
                      {card.type === CARD_TYPES.MCQ
                        ? 'MCQ'
                        : card.type === CARD_TYPES.FILL
                          ? 'Fill-in'
                          : 'Flashcard'}
                    </span>
                    <span className="draft-preview-front">
                      {card.front || '(empty front)'}
                    </span>
                  </summary>
                  <div className="draft-preview-body stack" style={{ gap: '0.55rem' }}>
                    <div className="field">
                      <label htmlFor={`draft-front-${i}`}>
                        {card.type === CARD_TYPES.MCQ
                          ? 'Question'
                          : card.type === CARD_TYPES.FILL
                            ? 'Prompt / blank'
                            : 'Front'}
                      </label>
                      <textarea
                        id={`draft-front-${i}`}
                        value={card.front || ''}
                        onChange={(e) => updateDraft(i, { front: e.target.value })}
                        style={{ minHeight: 72, maxHeight: '16vh' }}
                      />
                    </div>
                    {card.type === CARD_TYPES.MCQ ? (
                      <div className="stack" style={{ gap: '0.45rem' }}>
                        {(card.choices || []).map((choice, ci) => (
                          <div className="field" key={`draft-${i}-c-${ci}`}>
                            <label htmlFor={`draft-choice-${i}-${ci}`}>
                              Choice {String.fromCharCode(65 + ci)}
                              {card.correctIndex === ci ? ' (correct)' : ''}
                            </label>
                            <div className="mcq-edit-row">
                              <input
                                id={`draft-choice-${i}-${ci}`}
                                value={choice}
                                onChange={(e) => updateDraftChoice(i, ci, e.target.value)}
                              />
                              <button
                                type="button"
                                className={`choice-chip${card.correctIndex === ci ? ' active' : ''}`}
                                onClick={() => updateDraft(i, { correctIndex: ci })}
                                aria-label={`Mark choice ${String.fromCharCode(65 + ci)} as correct`}
                              >
                                ✓
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        <div className="field">
                          <label htmlFor={`draft-back-${i}`}>
                            {card.type === CARD_TYPES.FILL ? 'Answer' : 'Back'}
                          </label>
                          <textarea
                            id={`draft-back-${i}`}
                            value={card.back || ''}
                            onChange={(e) => updateDraft(i, { back: e.target.value })}
                            style={{ minHeight: 72, maxHeight: '16vh' }}
                          />
                        </div>
                        {card.type === CARD_TYPES.FILL && (
                          <div className="field">
                            <label htmlFor={`draft-alts-${i}`}>
                              Also accepted (comma-separated)
                            </label>
                            <input
                              id={`draft-alts-${i}`}
                              value={(card.acceptedAnswers || []).join(', ')}
                              onChange={(e) =>
                                updateDraft(i, {
                                  acceptedAnswers: e.target.value
                                    .split(',')
                                    .map((t) => t.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder="optional aliases"
                            />
                          </div>
                        )}
                      </>
                    )}
                    <div className="field">
                      <label htmlFor={`draft-tags-${i}`}>Tags (comma-separated)</label>
                      <input
                        id={`draft-tags-${i}`}
                        value={(card.tags || []).join(', ')}
                        onChange={(e) =>
                          updateDraft(i, {
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => removeDraft(i)}
                    >
                      Remove card
                    </button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

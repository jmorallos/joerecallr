import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { CardText } from '../components/CardText.jsx'
import { SaveDeckModal } from '../components/SaveDeckModal.jsx'
import { ScrollToTopButton } from '../components/ScrollToTopButton.jsx'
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

function draftTypeLabel(type) {
  if (type === CARD_TYPES.MCQ) return 'MCQ'
  if (type === CARD_TYPES.FILL) return 'Fill-in'
  return 'Flashcard'
}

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
  const [parseWarnings, setParseWarnings] = useState([])
  const [decks, setDecks] = useState([])
  const [preferDeckId, setPreferDeckId] = useState(location.state?.deckId || '')
  const [saveOpen, setSaveOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importSource, setImportSource] = useState('')

  useEffect(() => {
    listDecks().then((list) => {
      setDecks(list)
      if (location.state?.deckId) setPreferDeckId(location.state.deckId)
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

  const incompleteCount = useMemo(
    () => drafts.filter((c) => !String(c.front || '').trim()).length,
    [drafts],
  )

  const usableCount = drafts.length - incompleteCount

  const suggestedDeckName = useMemo(() => {
    const fromTopic = topic.trim()
    if (fromTopic) return fromTopic
    return ''
  }, [topic])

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
    const {
      cards,
      errors,
      warnings = [],
      format: resolvedFormat,
    } = parseStudyResponse(response, format)
    if (resolvedFormat && resolvedFormat !== format) setFormat(resolvedFormat)
    setDrafts(cards)
    setParseErrors(errors)
    setParseWarnings(warnings)
    if (cards.length) {
      const skipped = (errors || []).filter((e) => /skipped/i.test(e)).length
      setMessage(
        skipped
          ? `Parsed ${cards.length} cards (${skipped} skipped). Review before saving.`
          : `Parsed ${cards.length} cards. Review before saving.`,
      )
    } else {
      setMessage('')
    }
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

  function clearAllDrafts() {
    setDrafts([])
    setParseErrors([])
    setParseWarnings([])
    setMessage('')
  }

  function discardIncomplete() {
    setDrafts((prev) => prev.filter((c) => String(c.front || '').trim()))
  }

  function openSaveModal() {
    const usable = drafts.filter((c) => String(c.front || '').trim())
    if (!usable.length) {
      setMessage('Add at least one card with a front/question before saving.')
      return
    }
    setSaveOpen(true)
  }

  async function commitSave(choice) {
    const usable = drafts.filter((c) => String(c.front || '').trim())
    if (!usable.length) {
      setMessage('Add at least one card with a front/question before saving.')
      setSaveOpen(false)
      return
    }

    setSaving(true)
    try {
      let deckId = choice.deckId
      if (choice.mode === 'new') {
        const deck = await createAndSaveDeck(choice.name)
        setDecks((prev) => [deck, ...prev])
        deckId = deck.id
      }
      await addCardsBulk(deckId, usable)
      setSaveOpen(false)
      setMessage(`Saved ${usable.length} cards.`)
      navigate(`/decks/${deckId}`, {})
    } catch (err) {
      setMessage(err?.message || 'Could not save cards.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      <SaveDeckModal
        open={saveOpen}
        cardCount={usableCount}
        decks={decks}
        initialMode={preferDeckId ? 'existing' : 'new'}
        initialDeckId={preferDeckId}
        suggestedName={suggestedDeckName}
        saving={saving}
        onClose={() => {
          if (!saving) setSaveOpen(false)
        }}
        onConfirm={commitSave}
      />
      <section className="panel stack">
        <h2 className="notes-step-title">1 · Build prompt</h2>

        <div className="field">
          <span className="field-label" id="format-label">
            Format
          </span>
          <div className="choice-grid choice-grid-3" role="radiogroup" aria-labelledby="format-label">
            {[
              { value: 'flashcard', label: 'Flashcards' },
              { value: 'mcq', label: 'Multiple choice' },
              { value: 'fill', label: 'Fill-in' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={format === opt.value}
                className={`choice-chip${format === opt.value ? ' active' : ''}`}
                onClick={() => setFormat(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="field-hint">
            Changing Format updates the prompt only — drafts stay until you Parse again.
          </p>
        </div>

        <div className="field">
          <span className="field-label" id="answer-style-label">
            Answer style
          </span>
          <div className="choice-grid choice-grid-3" role="radiogroup" aria-labelledby="answer-style-label">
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
            <button
              type="button"
              role="radio"
              aria-checked={answerStyle === ANSWER_STYLES.PREDICT}
              className={`choice-chip${answerStyle === ANSWER_STYLES.PREDICT ? ' active' : ''}`}
              onClick={() => setAnswerStyle(ANSWER_STYLES.PREDICT)}
            >
              Predict
            </button>
          </div>
          <p className="field-hint">
            {answerStyle === ANSWER_STYLES.NAME
              ? 'Short answers: APIs, types, flags, commands — not explanations.'
              : answerStyle === ANSWER_STYLES.PREDICT
                ? 'Show a snippet or call; answer what it returns, throws, or does.'
                : 'Understanding prompts: what / why / how / tradeoffs with concise explanations.'}
          </p>
        </div>

        <div className="field">
          <label htmlFor="topic">Topic (optional)</label>
          <input
            id="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. React hooks, Postgres indexes"
          />
        </div>

        <div className="field">
          <span className="field-label" id="coverage-label">
            Coverage
          </span>
          <div className="choice-grid" role="radiogroup" aria-labelledby="coverage-label">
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
          <details className="notes-tips">
            <summary className="notes-tips-title">Tips for better cards</summary>
            <ul>
              <li>
                Don’t paste a whole book or huge PDF — copy one API section, README chunk, or
                snippet set.
              </li>
              <li>
                One library or topic per run; set Topic (and tags) so Study can filter later.
              </li>
              <li>
                If Claude builds a quiz UI, reply: “Output the same cards as a raw JSON array
                only.”
              </li>
              <li>
                More in the <Link to="/guide">Guide</Link>.
              </li>
            </ul>
          </details>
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
              .txt, .md, .docx, or .pdf
              {importSource ? ` · from ${importSource}` : ''}
            </p>
          </div>
          {importError && <div className="banner error">{importError}</div>}
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Paste docs, a README section, RFC notes, or a snippet…"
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
        <h2 className="notes-step-title">2 · Paste &amp; parse</h2>
        <div className="field">
          <label htmlFor="response">LLM response</label>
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
        {parseWarnings.length > 0 && (
          <div className="banner">
            {parseWarnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        )}
        {parseErrors.length > 0 && (
          <div className="banner error">
            {parseErrors.map((err) => (
              <div key={err}>{err}</div>
            ))}
          </div>
        )}
        {message && !drafts.length && <div className="banner">{message}</div>}
      </section>

      {drafts.length > 0 && (
        <section ref={saveSectionRef} className="panel stack">
          <h2 className="notes-step-title">3 · Review &amp; save</h2>
          {message && <div className="banner">{message}</div>}
          {parseWarnings.length > 0 && (
            <div className="banner">
              {parseWarnings.map((w) => (
                <div key={`save-${w}`}>{w}</div>
              ))}
            </div>
          )}
          {parseErrors.length > 0 && (
            <div className="banner error">
              {parseErrors.map((err) => (
                <div key={`save-${err}`}>{err}</div>
              ))}
            </div>
          )}

          <div className="action-stack">
            <button className="btn" type="button" onClick={openSaveModal}>
              Save {usableCount} cards…
            </button>
            <button className="btn btn-secondary" type="button" onClick={clearAllDrafts}>
              Discard all drafts
            </button>
            {incompleteCount > 0 && (
              <button className="btn btn-ghost" type="button" onClick={discardIncomplete}>
                Remove {incompleteCount} empty
              </button>
            )}
          </div>
          <p className="field-hint">
            You’ll name a new deck or confirm adding to an existing one before anything is saved.
          </p>

          <div className="draft-preview-header">
            <h3 className="draft-preview-title">Preview ({drafts.length})</h3>
            <p className="field-hint">Expand a card to edit.</p>
          </div>
          <ul className="card-list draft-preview-list">
            {drafts.map((card, i) => (
              <li key={`draft-${i}`} className="card-item draft-preview-item">
                <details>
                  <summary className="draft-preview-summary">
                    <span className="tag">{draftTypeLabel(card.type)}</span>
                    <CardText className="draft-preview-front">
                      {card.front || '(empty front)'}
                    </CardText>
                  </summary>
                  <div className="draft-preview-body stack">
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
                        className="draft-edit-area"
                        value={card.front || ''}
                        onChange={(e) => updateDraft(i, { front: e.target.value })}
                      />
                    </div>
                    {card.type === CARD_TYPES.MCQ ? (
                      <div className="draft-mcq-choices">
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
                            className="draft-edit-area"
                            value={card.back || ''}
                            onChange={(e) => updateDraft(i, { back: e.target.value })}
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
      <ScrollToTopButton />
    </div>
  )
}

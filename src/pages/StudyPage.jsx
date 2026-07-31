import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BackButton } from '../components/BackButton.jsx'
import { FillPrompt } from '../components/FillPrompt.jsx'
import { FlashCard } from '../components/FlashCard.jsx'
import { McqPrompt } from '../components/McqPrompt.jsx'
import { Modal } from '../components/Modal.jsx'
import { RatingBar } from '../components/RatingBar.jsx'
import { Timer } from '../components/Timer.jsx'
import { useStudyUi } from '../context/StudyUiContext.jsx'
import {
  CARD_TYPES,
  checkFillAnswer,
  isFill,
  isMcq,
  RATINGS,
  shuffleMcqChoices,
  STUDY_MODES,
} from '../core/models.js'
import {
  createCardResult,
  createSession,
  DEFAULT_PRESSURE_SECONDS,
  ratingFromTimeout,
  recordCardResult,
  summarizeSession,
  toSessionRecord,
} from '../core/sessionEngine.js'
import { filterDueCards } from '../core/sm2.js'
import { useConfirm } from '../hooks/useConfirm.jsx'
import { applySessionRatings, getDeck, getSrsMap, listCards } from '../storage/decks.js'
import { saveSession } from '../storage/sessions.js'

const TYPE_FILTERS = {
  ALL: 'all',
  FLASHCARD: CARD_TYPES.FLASHCARD,
  MCQ: CARD_TYPES.MCQ,
  FILL: CARD_TYPES.FILL,
}

function filterByCardType(cards, typeFilter) {
  if (!typeFilter || typeFilter === TYPE_FILTERS.ALL) return cards
  if (typeFilter === TYPE_FILTERS.MCQ) return cards.filter((c) => isMcq(c))
  if (typeFilter === TYPE_FILTERS.FILL) return cards.filter((c) => isFill(c))
  return cards.filter((c) => !isMcq(c) && !isFill(c))
}

export function StudyPage() {
  const { deckId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { setStudyActive, endSessionCleanly, registerLeaveHandlers } = useStudyUi()
  const [confirm, confirmDialog] = useConfirm()
  const restudyIds = location.state?.cardIds || location.state?.weakCardIds || null

  const [deck, setDeck] = useState(null)
  const [allCards, setAllCards] = useState([])
  const [srsMap, setSrsMap] = useState({})
  const [mode, setMode] = useState(STUDY_MODES.PRESSURE)
  const [tagFilter, setTagFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState(TYPE_FILTERS.ALL)
  const [dueOnly, setDueOnly] = useState(!restudyIds)
  const [pressureSeconds, setPressureSeconds] = useState(DEFAULT_PRESSURE_SECONDS)
  const [started, setStarted] = useState(false)
  const [session, setSession] = useState(null)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [mcqBundle, setMcqBundle] = useState(null)
  const [selectedIndex, setSelectedIndex] = useState(null)
  const [mcqRevealed, setMcqRevealed] = useState(false)
  const [fillRevealed, setFillRevealed] = useState(false)
  const [fillCorrect, setFillCorrect] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_PRESSURE_SECONDS)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [endConfirmOpen, setEndConfirmOpen] = useState(false)

  const startedAtRef = useRef(0)
  const lockedRef = useRef(false)
  const sessionRef = useRef(null)
  const indexRef = useRef(0)
  const queueRef = useRef([])
  const deadlineRef = useRef(0)
  const restartConfigRef = useRef(null)

  useEffect(() => {
    setStudyActive(started)
    return () => setStudyActive(false)
  }, [started, setStudyActive])

  useEffect(() => {
    async function load() {
      setLoading(true)
      const d = await getDeck(deckId)
      if (!d) {
        setError('Deck not found')
        setLoading(false)
        return
      }
      const cards = await listCards(deckId)
      const srs = await getSrsMap(cards.map((c) => c.id))
      setDeck(d)
      setAllCards(cards)
      setSrsMap(srs)
      setLoading(false)

      if (restudyIds?.length) {
        const byId = Object.fromEntries(cards.map((c) => [c.id, c]))
        const pool = restudyIds.map((id) => byId[id]).filter(Boolean)
        if (pool.length) {
          startWithCards(pool, STUDY_MODES.PACING, DEFAULT_PRESSURE_SECONDS)
        }
      }
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId])

  const tags = useMemo(() => {
    const set = new Set()
    allCards.forEach((c) => (c.tags || []).forEach((t) => set.add(t)))
    return [...set].sort()
  }, [allCards])

  const typeCounts = useMemo(() => {
    let flashcard = 0
    let mcq = 0
    let fill = 0
    for (const card of allCards) {
      if (isMcq(card)) mcq += 1
      else if (isFill(card)) fill += 1
      else flashcard += 1
    }
    return { flashcard, mcq, fill, all: allCards.length }
  }, [allCards])

  const setupPool = useMemo(() => {
    let pool = filterByCardType(allCards, typeFilter)
    if (tagFilter) {
      pool = pool.filter((c) => (c.tags || []).includes(tagFilter))
    }
    return pool
  }, [allCards, typeFilter, tagFilter])

  const dueInSetup = useMemo(
    () => filterDueCards(setupPool, srsMap).length,
    [setupPool, srsMap],
  )

  const queueCards = useMemo(() => {
    if (!session) return []
    const byId = Object.fromEntries(allCards.map((c) => [c.id, c]))
    return session.cardIds.map((id) => byId[id]).filter(Boolean)
  }, [session, allCards])

  useEffect(() => {
    queueRef.current = queueCards
  }, [queueCards])

  const current = queueCards[index] || null
  const currentIsMcq = isMcq(current)
  const currentIsFill = isFill(current)
  const waitingForAnswer = currentIsMcq
    ? !mcqRevealed
    : currentIsFill
      ? !fillRevealed
      : !revealed

  useEffect(() => {
    if (!current) return
    setFlipped(false)
    setRevealed(false)
    setSelectedIndex(null)
    setMcqRevealed(false)
    setFillRevealed(false)
    setFillCorrect(false)
    if (isMcq(current)) {
      setMcqBundle(shuffleMcqChoices(current))
    } else {
      setMcqBundle(null)
    }
  }, [current?.id])

  function armCardTimer(seconds) {
    startedAtRef.current = Date.now()
    deadlineRef.current = Date.now() + seconds * 1000
    setSecondsLeft(seconds)
  }

  function startWithCards(pool, studyMode, seconds) {
    restartConfigRef.current = {
      pool: [...pool],
      studyMode,
      seconds,
    }
    const nextSession = createSession({
      cards: pool,
      mode: studyMode,
      pressureSeconds: seconds,
      tagFilter: null,
    })
    sessionRef.current = nextSession
    indexRef.current = 0
    lockedRef.current = false
    setSession(nextSession)
    setIndex(0)
    setFlipped(false)
    setRevealed(false)
    setMcqRevealed(false)
    setFillRevealed(false)
    setFillCorrect(false)
    setSelectedIndex(null)
    setStarted(true)
    setError('')
    armCardTimer(nextSession.pressureSeconds)
  }

  function endSessionEarly() {
    const sess = sessionRef.current
    const queue = queueRef.current
    if (!sess) return
    setEndConfirmOpen(false)
    lockedRef.current = true
    return finishSessionAndGo({ ...sess, endedEarly: true }, queue)
  }

  const endSessionEarlyRef = useRef(endSessionEarly)
  endSessionEarlyRef.current = endSessionEarly

  useEffect(() => {
    if (!started) return undefined
    return registerLeaveHandlers({
      hasProgress: () => (sessionRef.current?.results?.length || 0) > 0,
      saveAndLeave: () => endSessionEarlyRef.current(),
    })
  }, [started, registerLeaveHandlers])

  async function restartSession() {
    const cfg = restartConfigRef.current
    if (!cfg?.pool?.length) return
    const ok = await confirm({
      title: 'Restart session?',
      message:
        'Discard all ratings from this session and start over. Nothing will be saved.',
      confirmLabel: 'Restart',
      cancelLabel: 'Keep studying',
      danger: true,
    })
    if (!ok) return
    lockedRef.current = false
    startWithCards(cfg.pool, cfg.studyMode, cfg.seconds)
  }

  async function finishSessionAndGo(sess, queue) {
    const cardsById = Object.fromEntries((queue || []).map((c) => [c.id, c]))
    const summary = summarizeSession(sess, cardsById)
    try {
      await applySessionRatings(sess.results || [])
      let sessionId = null
      if (summary.total > 0) {
        const record = await saveSession(toSessionRecord(deckId, summary))
        sessionId = record.id
      }
      endSessionCleanly()
      navigate(`/results/${deckId}`, {
        state: { sessionId },
        replace: true,
      })
    } catch (err) {
      lockedRef.current = false
      setError(err?.message || 'Could not save session results.')
    }
  }

  function beginStudy() {
    let pool = [...setupPool]
    if (dueOnly) pool = filterDueCards(pool, srsMap)
    if (!pool.length) {
      setError(
        dueOnly
          ? 'No due cards match this filter. Turn off “due only” or widen the type/tag filter.'
          : 'No cards match this filter.',
      )
      return
    }
    startWithCards(pool, mode, pressureSeconds)
  }

  function advance(rating, timedOut) {
    if (lockedRef.current) return
    const sess = sessionRef.current
    const idx = indexRef.current
    const queue = queueRef.current
    const card = queue[idx]
    if (!sess || !card) return

    lockedRef.current = true
    const elapsedMs = Date.now() - startedAtRef.current
    const result = createCardResult({
      cardId: card.id,
      rating,
      elapsedMs,
      timedOut,
    })
    const nextSession = recordCardResult(sess, result)
    const nextIndex = idx + 1

    if (nextIndex >= nextSession.cardIds.length) {
      finishSessionAndGo(nextSession, queue)
      return
    }

    sessionRef.current = nextSession
    indexRef.current = nextIndex
    setSession(nextSession)
    setIndex(nextIndex)
    setFlipped(false)
    setRevealed(false)
    setMcqRevealed(false)
    setFillRevealed(false)
    setFillCorrect(false)
    setSelectedIndex(null)
    armCardTimer(nextSession.pressureSeconds)
    lockedRef.current = false
  }

  function handleMcqSelect(choiceIndex) {
    if (mcqRevealed || lockedRef.current || !mcqBundle) return
    setSelectedIndex(choiceIndex)
    setMcqRevealed(true)
  }

  function handleFillSubmit(value) {
    if (fillRevealed || lockedRef.current || !current) return
    const correct = checkFillAnswer(value, current)
    setFillCorrect(correct)
    setFillRevealed(true)
  }

  const mcqCorrect =
    mcqBundle && selectedIndex != null
      ? selectedIndex === mcqBundle.correctDisplayIndex
      : false
  const suggestedGrade = currentIsMcq
    ? mcqRevealed
      ? mcqCorrect
        ? RATINGS.GOOD
        : RATINGS.AGAIN
      : null
    : currentIsFill
      ? fillRevealed
        ? fillCorrect
          ? RATINGS.GOOD
          : RATINGS.AGAIN
        : null
      : null

  const ratingHint = suggestedGrade
    ? `Suggested: ${suggestedGrade === RATINGS.GOOD ? 'Good' : 'Again'} — confirm or change`
    : ''

  useEffect(() => {
    if (!started || !session || !current || endConfirmOpen) return undefined

    function onKeyDown(e) {
      const tag = e.target?.tagName
      const typing =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        e.target?.isContentEditable
      if (typing) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const key = e.key

      if (currentIsMcq && !mcqRevealed) {
        const letter = key.toLowerCase()
        const idx = 'abcd'.indexOf(letter)
        if (idx >= 0 && mcqBundle?.options?.[idx] != null) {
          e.preventDefault()
          handleMcqSelect(idx)
          return
        }
        if (key === 's' || key === 'S') {
          e.preventDefault()
          advance(RATINGS.SKIP, false)
        }
        return
      }

      if (currentIsFill && !fillRevealed) {
        if (key === 's' || key === 'S') {
          e.preventDefault()
          advance(RATINGS.SKIP, false)
        }
        return
      }

      const canRate =
        (currentIsMcq && mcqRevealed) ||
        (currentIsFill && fillRevealed) ||
        (!currentIsMcq && !currentIsFill && revealed)

      if (!currentIsMcq && !currentIsFill && !revealed) {
        if (key === ' ' || key === 'Enter') {
          e.preventDefault()
          setFlipped((v) => !v)
          setRevealed(true)
        }
        return
      }

      if (!canRate) return

      const map = {
        '1': RATINGS.AGAIN,
        '2': RATINGS.HARD,
        '3': RATINGS.GOOD,
        '0': RATINGS.SKIP,
        a: RATINGS.AGAIN,
        h: RATINGS.HARD,
        g: RATINGS.GOOD,
        s: RATINGS.SKIP,
      }
      const rating = map[key.toLowerCase()] ?? map[key]
      if (!rating) return
      e.preventDefault()
      advance(rating, false)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    started,
    session,
    current?.id,
    endConfirmOpen,
    currentIsMcq,
    currentIsFill,
    mcqRevealed,
    fillRevealed,
    revealed,
    mcqBundle,
    selectedIndex,
  ])

  useEffect(() => {
    if (!endConfirmOpen) return undefined
    const pausedAt = Date.now()
    return () => {
      deadlineRef.current += Date.now() - pausedAt
    }
  }, [endConfirmOpen])

  useEffect(() => {
    if (!started || !session || !current || !waitingForAnswer || endConfirmOpen) {
      return undefined
    }
    if (session.mode !== STUDY_MODES.PRESSURE) return undefined

    const tick = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining <= 0) {
        window.clearInterval(tick)
        advance(ratingFromTimeout(), true)
      }
    }, 250)

    return () => window.clearInterval(tick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    started,
    session?.mode,
    session?.pressureSeconds,
    index,
    waitingForAnswer,
    current?.id,
    endConfirmOpen,
  ])

  if (loading) {
    return (
      <div className="stack">
        <p className="muted loading-line">Loading…</p>
      </div>
    )
  }

  if (error && !deck) {
    return (
      <div className="stack">
        <div className="banner error">{error}</div>
        <BackButton to="/" label="Back to decks" />
      </div>
    )
  }

  if (!started) {
    return (
      <div key="study-setup" className="stack stage-transition">
        {confirmDialog}
        {error && <div className="banner error">{error}</div>}

        <section className="panel stack">
          <div className="field">
            <label htmlFor="mode">Mode</label>
            <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value={STUDY_MODES.PRESSURE}>Pressure — visible countdown</option>
              <option value={STUDY_MODES.PACING}>Pacing — track time silently</option>
            </select>
          </div>

          {mode === STUDY_MODES.PRESSURE && (
            <div className="field">
              <label htmlFor="seconds">Seconds per card</label>
              <input
                id="seconds"
                type="number"
                min={5}
                max={120}
                value={pressureSeconds}
                onChange={(e) =>
                  setPressureSeconds(Number(e.target.value) || DEFAULT_PRESSURE_SECONDS)
                }
              />
            </div>
          )}

          <div className="field">
            <span className="field-label" id="type-filter-label">
              Card type
            </span>
            <div
              className="choice-grid"
              role="radiogroup"
              aria-labelledby="type-filter-label"
            >
              {[
                {
                  value: TYPE_FILTERS.ALL,
                  label: `Mixed (${typeCounts.all})`,
                  disabled: typeCounts.all === 0,
                },
                {
                  value: TYPE_FILTERS.FLASHCARD,
                  label: `Flashcards (${typeCounts.flashcard})`,
                  disabled: typeCounts.flashcard === 0,
                },
                {
                  value: TYPE_FILTERS.MCQ,
                  label: `MCQ (${typeCounts.mcq})`,
                  disabled: typeCounts.mcq === 0,
                },
                {
                  value: TYPE_FILTERS.FILL,
                  label: `Fill-in (${typeCounts.fill})`,
                  disabled: typeCounts.fill === 0,
                },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={typeFilter === opt.value}
                  className={`choice-chip${typeFilter === opt.value ? ' active' : ''}`}
                  onClick={() => {
                    setTypeFilter(opt.value)
                    setError('')
                  }}
                  disabled={opt.disabled}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="field-hint">
              Mix all types, or focus flashcards, MCQ, or fill-in-the-blank this session.
            </p>
          </div>

          <div className="field">
            <label htmlFor="tag">Tag filter (optional)</label>
            <select
              id="tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <label className="row" style={{ gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={dueOnly}
              onChange={(e) => setDueOnly(e.target.checked)}
            />
            Due cards only ({dueInSetup} of {setupPool.length})
          </label>

          <button
            type="button"
            className="btn mobile-full"
            onClick={beginStudy}
            disabled={setupPool.length === 0}
          >
            Start session
          </button>
          <Link
            className="btn btn-secondary mobile-full"
            to={`/decks/${deckId}`}
          >
            Edit deck
          </Link>
        </section>
      </div>
    )
  }

  if (!current) {
    return (
      <div key="study-warming" className="study-shell stage-transition">
        <p className="muted loading-line">Starting session…</p>
      </div>
    )
  }

  return (
    <div key="study-session" className="study-shell stage-transition">
      {confirmDialog}
      <div className="study-progress">
        <span>
          {index + 1} / {queueCards.length}
        </span>
        <Timer
          secondsLeft={secondsLeft}
          mode={session.mode}
          visible={session.mode === STUDY_MODES.PRESSURE && waitingForAnswer}
        />
      </div>
      <div className="study-session-actions">
        <button
          type="button"
          className="btn btn-secondary study-session-icon-btn"
          onClick={restartSession}
          aria-label="Restart session"
          title="Restart session"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-2.6-6.3" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
        <button
          type="button"
          className="btn btn-danger study-session-btn"
          onClick={() => setEndConfirmOpen(true)}
        >
          End session
        </button>
      </div>

      <Modal
        open={endConfirmOpen}
        title="End session?"
        onClose={() => setEndConfirmOpen(false)}
        closeOnBackdrop={false}
      >
        <p className="muted" style={{ marginTop: 0 }}>
          Save ratings so far, skip the rest, and open results.
        </p>
        <div className="action-stack">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setEndConfirmOpen(false)}
          >
            Keep studying
          </button>
          <button type="button" className="btn" onClick={endSessionEarly}>
            End & save
          </button>
        </div>
      </Modal>

      {(current.tags || []).length > 0 && (
        <div className="tag-row">
          {current.tags.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      )}

      <div key={current.id} className="stage-transition study-card-stage">
      {currentIsMcq && mcqBundle ? (
        <>
          <McqPrompt
            front={current.front}
            options={mcqBundle.options}
            correctDisplayIndex={mcqBundle.correctDisplayIndex}
            selectedIndex={selectedIndex}
            revealed={mcqRevealed}
            onSelect={handleMcqSelect}
          />
          {mcqRevealed ? (
            <RatingBar
              suggestedRating={suggestedGrade}
              hint={ratingHint}
              onRate={(rating) => advance(rating, false)}
            />
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => advance(RATINGS.SKIP, false)}
            >
              Skip
            </button>
          )}
        </>
      ) : currentIsFill ? (
        <>
          <FillPrompt
            front={current.front}
            answerCard={current}
            revealed={fillRevealed}
            wasCorrect={fillCorrect}
            onSubmit={handleFillSubmit}
          />
          {fillRevealed ? (
            <RatingBar
              suggestedRating={suggestedGrade}
              hint={ratingHint}
              onRate={(rating) => advance(rating, false)}
            />
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={() => advance(RATINGS.SKIP, false)}
            >
              Skip
            </button>
          )}
        </>
      ) : (
        <>
          <FlashCard
            front={current.front}
            back={current.back}
            flipped={flipped}
            onFlip={() => {
              setFlipped((v) => !v)
              setRevealed(true)
            }}
          />
          {revealed ? (
            <RatingBar onRate={(rating) => advance(rating, false)} />
          ) : (
            <p className="muted study-hint">Flip the card, then rate yourself.</p>
          )}
        </>
      )}
      </div>
    </div>
  )
}

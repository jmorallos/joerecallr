import { useEffect, useRef, useState } from 'react'
import { getFillAnswerList } from '../core/models.js'
import { CardText } from './CardText.jsx'

export function FillPrompt({
  front,
  answerCard,
  revealed,
  wasCorrect,
  disabled,
  onSubmit,
}) {
  const [value, setValue] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    setValue('')
    if (!revealed) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [front, revealed])

  function submit() {
    if (disabled || revealed) return
    onSubmit?.(value)
  }

  const answers = revealed ? getFillAnswerList(answerCard) : []

  return (
    <div className="fill-stage">
      <div className="mcq-prompt-card">
        <span className="flash-label">Fill in</span>
        <CardText className="flash-text">{front}</CardText>
      </div>

      <form
        className="fill-form"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label className="sr-only" htmlFor="fill-answer">
          Your answer
        </label>
        <input
          ref={inputRef}
          id="fill-answer"
          className="fill-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Type your answer…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={disabled || revealed}
        />
        {!revealed && (
          <button
            type="submit"
            className="btn btn-block"
            disabled={disabled || !value.trim()}
          >
            Check answer
          </button>
        )}
      </form>

      {revealed && (
        <>
          <p className={`mcq-feedback${wasCorrect ? ' ok' : ' bad'}`}>
            {wasCorrect ? 'Correct' : 'Incorrect'}
          </p>
          <div className="fill-reveal">
            <span className="flash-label">Answer</span>
            <CardText className="fill-reveal-text">{answers[0] || '—'}</CardText>
            {answers.length > 1 && (
              <p className="field-hint">Also accepted: {answers.slice(1).join(' · ')}</p>
            )}
            {!wasCorrect && value.trim() && (
              <p className="field-hint">You typed: {value.trim()}</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

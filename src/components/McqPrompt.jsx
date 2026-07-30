import { useEffect, useMemo, useState } from 'react'

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export function McqPrompt({
  front,
  options,
  correctDisplayIndex,
  selectedIndex,
  revealed,
  disabled,
  onSelect,
}) {
  return (
    <div className="mcq-stage">
      <div className="mcq-prompt-card">
        <span className="flash-label">Question</span>
        <p className="flash-text">{front}</p>
      </div>
      <div className="mcq-choices" role="listbox" aria-label="Answer choices">
        {options.map((text, i) => {
          let stateClass = ''
          if (revealed) {
            if (i === correctDisplayIndex) stateClass = ' correct'
            else if (i === selectedIndex) stateClass = ' wrong'
          } else if (i === selectedIndex) {
            stateClass = ' selected'
          }
          return (
            <button
              key={`${i}-${text}`}
              type="button"
              role="option"
              aria-selected={selectedIndex === i}
              className={`mcq-choice${stateClass}`}
              disabled={disabled || revealed}
              onClick={() => onSelect?.(i)}
            >
              <span className="mcq-letter">{LETTERS[i] || i + 1}</span>
              <span className="mcq-choice-text">{text}</span>
            </button>
          )
        })}
      </div>
      {revealed && (
        <p className={`mcq-feedback${selectedIndex === correctDisplayIndex ? ' ok' : ' bad'}`}>
          {selectedIndex === correctDisplayIndex ? 'Correct' : 'Incorrect'}
        </p>
      )}
    </div>
  )
}

import { RATINGS } from '../core/models.js'

const BUTTONS = [
  { rating: RATINGS.AGAIN, label: 'Again', className: 'btn btn-danger' },
  { rating: RATINGS.HARD, label: 'Hard', className: 'btn btn-warn' },
  { rating: RATINGS.GOOD, label: 'Good', className: 'btn btn-ok' },
  { rating: RATINGS.SKIP, label: 'Skip', className: 'btn btn-secondary' },
]

export function RatingBar({
  onRate,
  disabled = false,
  suggestedRating = null,
  hint = '',
}) {
  return (
    <div className="rating-dock">
      {hint ? <p className="rating-hint">{hint}</p> : null}
      <div className="rating-bar" role="group" aria-label="Rate this card">
        {BUTTONS.map((btn) => {
          const isSuggested = suggestedRating === btn.rating
          return (
            <button
              key={btn.rating}
              type="button"
              className={`${btn.className}${isSuggested ? ' rating-suggested' : ''}`}
              disabled={disabled}
              aria-pressed={isSuggested || undefined}
              title={isSuggested ? `Suggested: ${btn.label}` : undefined}
              onClick={() => onRate(btn.rating)}
            >
              {btn.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

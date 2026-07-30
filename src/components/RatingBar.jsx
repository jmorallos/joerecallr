import { RATINGS } from '../core/models.js'

export function RatingBar({ onRate, disabled = false }) {
  return (
    <div className="rating-dock">
      <div className="rating-bar" role="group" aria-label="Rate this card">
        <button
          type="button"
          className="btn btn-ok"
          disabled={disabled}
          onClick={() => onRate(RATINGS.GOT_IT)}
        >
          Got it
        </button>
        <button
          type="button"
          className="btn btn-warn"
          disabled={disabled}
          onClick={() => onRate(RATINGS.STRUGGLED)}
        >
          Struggled
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={disabled}
          onClick={() => onRate(RATINGS.SKIP)}
        >
          Skip
        </button>
      </div>
    </div>
  )
}

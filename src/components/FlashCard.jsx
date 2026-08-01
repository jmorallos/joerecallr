import { CardText } from './CardText.jsx'

export function FlashCard({ front, back, flipped, onFlip, disabled = false }) {
  return (
    <div className="flash-stage">
      <button
        type="button"
        className={`flash-card${flipped ? ' flipped' : ''}`}
        onClick={() => {
          if (!disabled) onFlip?.()
        }}
        aria-label={flipped ? 'Flip card back to question' : 'Flip card to reveal answer'}
        disabled={disabled}
      >
        <div className="flash-face front">
          <span className="flash-label">Front</span>
          <CardText className="flash-text">{front}</CardText>
          {!flipped && (
            <p className="muted" style={{ marginTop: '1rem' }}>
              Tap to flip
            </p>
          )}
        </div>
        <div className="flash-face back">
          <span className="flash-label">Back</span>
          <CardText className="flash-text">{back}</CardText>
          {flipped && (
            <p className="muted" style={{ marginTop: '1rem' }}>
              Tap to flip back
            </p>
          )}
        </div>
      </button>
    </div>
  )
}

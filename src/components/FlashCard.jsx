export function FlashCard({ front, back, flipped, onFlip, disabled = false }) {
  return (
    <div className="flash-stage">
      <button
        type="button"
        className={`flash-card${flipped ? ' flipped' : ''}`}
        onClick={() => {
          if (!disabled && !flipped) onFlip?.()
        }}
        aria-label={flipped ? 'Card answer showing' : 'Flip card to reveal answer'}
        disabled={disabled}
      >
        <div className="flash-face front">
          <span className="flash-label">Front</span>
          <p className="flash-text">{front}</p>
          {!flipped && <p className="muted" style={{ marginTop: '1rem' }}>Tap to flip</p>}
        </div>
        <div className="flash-face back">
          <span className="flash-label">Back</span>
          <p className="flash-text">{back}</p>
        </div>
      </button>
    </div>
  )
}

export function Timer({ secondsLeft, mode, visible }) {
  if (!visible) {
    return <span className="timer hidden-mode" aria-hidden="true">--</span>
  }

  const urgent = mode === 'pressure' && secondsLeft <= 5
  return (
    <span
      className={`timer${urgent ? ' urgent' : ''}`}
      role="timer"
      aria-live="polite"
      aria-label={`${secondsLeft} seconds remaining`}
    >
      {secondsLeft}s
    </span>
  )
}

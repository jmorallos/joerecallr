import { Link, useNavigate } from 'react-router-dom'

export function BackButton({ to = '/', label = 'Back' }) {
  const navigate = useNavigate()

  function handleClick(e) {
    // Prefer history back when it stays in-app; fall back to `to`
    if (window.history.length > 1 && to === -1) {
      e.preventDefault()
      navigate(-1)
    }
  }

  if (to === -1) {
    return (
      <button type="button" className="back-btn" onClick={() => navigate(-1)}>
        <span aria-hidden="true">←</span> {label}
      </button>
    )
  }

  return (
    <Link className="back-btn" to={to} onClick={handleClick}>
      <span aria-hidden="true">←</span> {label}
    </Link>
  )
}

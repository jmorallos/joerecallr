import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Soften route changes: fade/slide the page in and reset main scroll.
 */
export function PageTransition({ children }) {
  const location = useLocation()
  const mainRef = useRef(null)

  useEffect(() => {
    const main = document.querySelector('.app-main')
    if (main) main.scrollTop = 0
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div
      key={location.pathname}
      ref={mainRef}
      className="page-transition"
    >
      {children}
    </div>
  )
}

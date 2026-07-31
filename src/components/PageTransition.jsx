import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Reset scroll on route change without remounting pages.
 * Remounting (key=pathname) + opacity:0 enter was causing a flash on every nav.
 */
export function PageTransition({ children }) {
  const location = useLocation()

  useEffect(() => {
    const main = document.querySelector('.app-main')
    if (main) main.scrollTop = 0
    window.scrollTo(0, 0)
  }, [location.pathname])

  return children
}

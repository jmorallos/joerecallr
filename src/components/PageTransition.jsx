import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Soft enter on route change + scroll reset.
 * Starts near full opacity so nav never flashes blank.
 */
export function PageTransition({ children }) {
  const location = useLocation()

  useEffect(() => {
    const main = document.querySelector('.app-main')
    if (main) main.scrollTop = 0
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div key={location.pathname} className="page-view">
      {children}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

function readScrollTop() {
  const main = document.querySelector('.app-main')
  return Math.max(main?.scrollTop ?? 0, window.scrollY)
}

function scrollToTop() {
  const main = document.querySelector('.app-main')
  main?.scrollTo({ top: 0, behavior: 'smooth' })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

export function ScrollToTopButton({ threshold = 320 }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    function onScroll() {
      setVisible(readScrollTop() > threshold)
    }

    onScroll()
    const main = document.querySelector('.app-main')
    main?.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      main?.removeEventListener('scroll', onScroll)
      window.removeEventListener('scroll', onScroll)
    }
  }, [threshold])

  if (!visible) return null

  return createPortal(
    <button
      type="button"
      className="scroll-top-btn"
      aria-label="Scroll to top"
      onClick={scrollToTop}
    >
      <span aria-hidden="true">↑</span>
    </button>,
    document.body,
  )
}

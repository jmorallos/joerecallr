import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

/**
 * items: { id, label, onClick?, to?, danger?, state? }[]
 */
export function OverflowMenu({ label = 'Options', items = [] }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return undefined

    function onPointerDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="overflow-menu" ref={rootRef}>
      <button
        type="button"
        className="overflow-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div className="overflow-panel" id={menuId} role="menu">
          {items.map((item) => {
            const className = `overflow-item${item.danger ? ' overflow-item-danger' : ''}`
            if (item.to) {
              return (
                <Link
                  key={item.id || item.label}
                  role="menuitem"
                  className={className}
                  to={item.to}
                  state={item.state}
                  onClick={() => {
                    setOpen(false)
                    item.onClick?.()
                  }}
                >
                  {item.label}
                </Link>
              )
            }
            return (
              <button
                key={item.id || item.label}
                type="button"
                role="menuitem"
                className={className}
                onClick={() => {
                  setOpen(false)
                  item.onClick?.()
                }}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

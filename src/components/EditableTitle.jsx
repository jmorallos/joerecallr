import { useEffect, useRef, useState } from 'react'

export function EditableTitle({ value, onSave, className = 'page-title' }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef(null)
  const cancelingRef = useRef(false)

  useEffect(() => {
    if (!editing) setDraft(value)
  }, [value, editing])

  useEffect(() => {
    if (editing) {
      cancelingRef.current = false
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  async function commit() {
    if (cancelingRef.current) {
      cancelingRef.current = false
      return
    }
    const next = draft.trim()
    setEditing(false)
    if (!next || next === value) {
      setDraft(value)
      return
    }
    await onSave?.(next)
  }

  function cancel() {
    cancelingRef.current = true
    setDraft(value)
    setEditing(false)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        className={`editable-title-input ${className}`}
        value={draft}
        aria-label="Deck name"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          commit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') {
            e.preventDefault()
            cancel()
          }
        }}
      />
    )
  }

  return (
    <button
      type="button"
      className={`editable-title-btn ${className}`}
      onClick={() => setEditing(true)}
      title="Tap to rename"
      aria-label={`Rename deck: ${value}`}
    >
      <span className="editable-title-text">{value}</span>
      <span className="editable-title-hint" aria-hidden="true">
        ✎
      </span>
    </button>
  )
}

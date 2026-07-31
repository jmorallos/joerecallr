import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { Modal } from '../components/Modal.jsx'

const StudyUiContext = createContext({
  studyActive: false,
  setStudyActive: () => {},
  endSessionCleanly: () => {},
  registerLeaveHandlers: () => () => {},
})

export function StudyUiProvider({ children }) {
  const [studyActive, setStudyActive] = useState(false)
  const skipBlockRef = useRef(false)
  const leaveHandlersRef = useRef({
    saveAndLeave: null,
    hasProgress: () => false,
  })

  const endSessionCleanly = useCallback(() => {
    skipBlockRef.current = true
    setStudyActive(false)
  }, [])

  const registerLeaveHandlers = useCallback((handlers) => {
    leaveHandlersRef.current = {
      saveAndLeave: handlers?.saveAndLeave || null,
      hasProgress: handlers?.hasProgress || (() => false),
    }
    return () => {
      leaveHandlersRef.current = {
        saveAndLeave: null,
        hasProgress: () => false,
      }
    }
  }, [])

  const value = useMemo(
    () => ({
      studyActive,
      setStudyActive,
      endSessionCleanly,
      registerLeaveHandlers,
    }),
    [studyActive, endSessionCleanly, registerLeaveHandlers],
  )

  return (
    <StudyUiContext.Provider value={value}>
      {children}
      <SessionLeaveGuard
        studyActive={studyActive}
        skipBlockRef={skipBlockRef}
        setStudyActive={setStudyActive}
        leaveHandlersRef={leaveHandlersRef}
      />
    </StudyUiContext.Provider>
  )
}

export function useStudyUi() {
  return useContext(StudyUiContext)
}

function SessionLeaveGuard({
  studyActive,
  skipBlockRef,
  setStudyActive,
  leaveHandlersRef,
}) {
  const [saving, setSaving] = useState(false)
  const [canSave, setCanSave] = useState(false)

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (skipBlockRef.current) return false
    if (!studyActive) return false
    return currentLocation.pathname !== nextLocation.pathname
  })

  useEffect(() => {
    if (!studyActive) return undefined
    function onBeforeUnload(e) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [studyActive])

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (!skipBlockRef.current) return
    skipBlockRef.current = false
    blocker.proceed?.()
  }, [blocker, skipBlockRef])

  useEffect(() => {
    if (blocker.state !== 'blocked') {
      setCanSave(false)
      setSaving(false)
      return
    }
    const handlers = leaveHandlersRef.current
    setCanSave(Boolean(handlers.saveAndLeave && handlers.hasProgress?.()))
  }, [blocker.state, leaveHandlersRef])

  function stay() {
    if (saving) return
    blocker.reset?.()
  }

  function leaveWithoutSaving() {
    if (saving) return
    skipBlockRef.current = true
    setStudyActive(false)
    blocker.proceed?.()
  }

  async function saveAndLeave() {
    const fn = leaveHandlersRef.current.saveAndLeave
    if (!fn || saving) return
    setSaving(true)
    try {
      skipBlockRef.current = true
      setStudyActive(false)
      blocker.reset?.()
      await fn()
    } finally {
      setSaving(false)
    }
  }

  const open = blocker.state === 'blocked'

  return (
    <Modal open={open} title="Leave study?" onClose={stay} closeOnBackdrop={false}>
      <p className="muted" style={{ marginTop: 0 }}>
        {canSave
          ? 'Save ratings so far (opens results), or leave without saving.'
          : 'Nothing rated yet. Leave this session?'}
      </p>
      <div className="action-stack">
        <button type="button" className="btn btn-secondary" onClick={stay} disabled={saving}>
          Keep studying
        </button>
        {canSave ? (
          <button type="button" className="btn" onClick={saveAndLeave} disabled={saving}>
            {saving ? 'Saving…' : 'Save & leave'}
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-danger"
          onClick={leaveWithoutSaving}
          disabled={saving}
        >
          Leave without saving
        </button>
      </div>
    </Modal>
  )
}

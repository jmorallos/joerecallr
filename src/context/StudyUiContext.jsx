import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { Modal } from '../components/Modal.jsx'

const StudyUiContext = createContext({
  studyActive: false,
  setStudyActive: () => {},
  endSessionCleanly: () => {},
})

export function StudyUiProvider({ children }) {
  const [studyActive, setStudyActive] = useState(false)
  const skipBlockRef = useRef(false)

  const endSessionCleanly = useCallback(() => {
    skipBlockRef.current = true
    setStudyActive(false)
  }, [])

  const value = useMemo(
    () => ({ studyActive, setStudyActive, endSessionCleanly }),
    [studyActive, endSessionCleanly],
  )

  return (
    <StudyUiContext.Provider value={value}>
      {children}
      <SessionLeaveGuard
        studyActive={studyActive}
        skipBlockRef={skipBlockRef}
        setStudyActive={setStudyActive}
      />
    </StudyUiContext.Provider>
  )
}

export function useStudyUi() {
  return useContext(StudyUiContext)
}

function SessionLeaveGuard({ studyActive, skipBlockRef, setStudyActive }) {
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

  function stay() {
    blocker.reset?.()
  }

  function leave() {
    skipBlockRef.current = true
    setStudyActive(false)
    blocker.proceed?.()
  }

  return (
    <Modal
      open={blocker.state === 'blocked'}
      title="Leave study session?"
      onClose={stay}
      closeOnBackdrop={false}
    >
      <p className="muted" style={{ marginTop: 0 }}>
        Your current session progress will be lost if you leave now.
      </p>
      <div className="action-stack">
        <button type="button" className="btn" onClick={stay}>
          Keep studying
        </button>
        <button type="button" className="btn btn-danger" onClick={leave}>
          Leave session
        </button>
      </div>
    </Modal>
  )
}

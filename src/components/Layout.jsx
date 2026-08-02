import { useCallback, useEffect, useState } from 'react'
import { NavLink, Link, useLocation, useParams } from 'react-router-dom'
import { useStudyUi } from '../context/StudyUiContext.jsx'
import { getDeck, renameDeck } from '../storage/decks.js'
import { EditableTitle } from './EditableTitle.jsx'
import { PageTransition } from './PageTransition.jsx'

export function Layout({ children }) {
  const { studyActive } = useStudyUi()
  const hideBottomTabs = studyActive
  const { deckId } = useParams()
  const location = useLocation()
  const [deckName, setDeckName] = useState('')

  const isDeckEditor = Boolean(deckId && location.pathname === `/decks/${deckId}`)

  useEffect(() => {
    let cancelled = false
    if (!deckId) {
      setDeckName('')
      return undefined
    }
    ;(async () => {
      const deck = await getDeck(deckId)
      if (!cancelled) setDeckName(deck?.name || '')
    })()
    return () => {
      cancelled = true
    }
  }, [deckId, location.pathname])

  const handleRename = useCallback(
    async (nextName) => {
      if (!deckId) return
      const updated = await renameDeck(deckId, nextName)
      setDeckName(updated.name)
    },
    [deckId],
  )

  return (
    <div
      className={`app-shell${studyActive ? ' study-active' : ''}${hideBottomTabs ? ' hide-bottom-tabs' : ''}`}
    >
      <header className="app-header">
        <div className="app-header-inner">
          {deckId && deckName ? (
            isDeckEditor ? (
              <EditableTitle
                value={deckName}
                onSave={handleRename}
                className="brand"
              />
            ) : (
              <Link className="brand" to={`/decks/${deckId}`} title={deckName}>
                {deckName}
              </Link>
            )
          ) : (
            <Link className="brand" to="/">
              JoeRecallr
            </Link>
          )}
          <nav className="nav-links nav-links-top" aria-label="Main">
            <NavLink to="/" end>
              Decks
            </NavLink>
            <NavLink to="/notes">Notes</NavLink>
            <NavLink to="/guide">Guide</NavLink>
          </nav>
        </div>
      </header>

      <main className={`app-main${studyActive ? ' app-main-study' : ''}`}>
        <PageTransition>{children}</PageTransition>
      </main>

      <nav
        className={`bottom-tabs${hideBottomTabs ? ' bottom-tabs-away' : ''}`}
        aria-label="Primary"
        aria-hidden={hideBottomTabs || undefined}
      >
        <NavLink to="/" end className="bottom-tab" tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Decks</span>
        </NavLink>
        <NavLink to="/notes" className="bottom-tab" tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Notes</span>
        </NavLink>
        <NavLink to="/guide" className="bottom-tab" tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Guide</span>
        </NavLink>
      </nav>
    </div>
  )
}

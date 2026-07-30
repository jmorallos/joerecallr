import { NavLink, Link } from 'react-router-dom'
import { useStudyUi } from '../context/StudyUiContext.jsx'
import { PageTransition } from './PageTransition.jsx'

export function Layout({ children }) {
  const { studyActive } = useStudyUi()
  const hideBottomTabs = studyActive

  return (
    <div
      className={`app-shell${studyActive ? ' study-active' : ''}${hideBottomTabs ? ' hide-bottom-tabs' : ''}`}
    >
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" to="/" viewTransition>
            JiaRecallr
          </Link>
          <nav className="nav-links nav-links-top" aria-label="Main">
            <NavLink to="/" end viewTransition>
              Decks
            </NavLink>
            <NavLink to="/notes" viewTransition>
              Notes
            </NavLink>
            <NavLink to="/guide" viewTransition>
              Guide
            </NavLink>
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
        <NavLink to="/" end className="bottom-tab" viewTransition tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Decks</span>
        </NavLink>
        <NavLink to="/notes" className="bottom-tab" viewTransition tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Notes</span>
        </NavLink>
        <NavLink to="/guide" className="bottom-tab" viewTransition tabIndex={hideBottomTabs ? -1 : undefined}>
          <span className="bottom-tab-label">Guide</span>
        </NavLink>
      </nav>
    </div>
  )
}

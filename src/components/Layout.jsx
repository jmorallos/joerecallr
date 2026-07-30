import { NavLink, Link } from 'react-router-dom'
import { useStudyUi } from '../context/StudyUiContext.jsx'

export function Layout({ children }) {
  const { studyActive } = useStudyUi()
  const hideBottomTabs = studyActive

  return (
    <div
      className={`app-shell${studyActive ? ' study-active' : ''}${hideBottomTabs ? ' hide-bottom-tabs' : ''}`}
    >
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="brand" to="/">
            JiaRecallr
          </Link>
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
        {children}
      </main>

      {!hideBottomTabs && (
        <nav className="bottom-tabs" aria-label="Primary">
          <NavLink to="/" end className="bottom-tab">
            <span className="bottom-tab-label">Decks</span>
          </NavLink>
          <NavLink to="/notes" className="bottom-tab">
            <span className="bottom-tab-label">Notes</span>
          </NavLink>
          <NavLink to="/guide" className="bottom-tab">
            <span className="bottom-tab-label">Guide</span>
          </NavLink>
        </nav>
      )}
    </div>
  )
}

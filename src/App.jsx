import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout.jsx'
import { StudyUiProvider } from './context/StudyUiContext.jsx'
import { DeckEditorPage } from './pages/DeckEditorPage.jsx'
import { GuidePage } from './pages/GuidePage.jsx'
import { HomePage } from './pages/HomePage.jsx'
import { NotesPage } from './pages/NotesPage.jsx'
import { ResultsPage } from './pages/ResultsPage.jsx'
import { StudyPage } from './pages/StudyPage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <StudyUiProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/decks/:deckId" element={<DeckEditorPage />} />
            <Route path="/study/:deckId" element={<StudyPage />} />
            <Route path="/results/:deckId" element={<ResultsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </StudyUiProvider>
    </BrowserRouter>
  )
}

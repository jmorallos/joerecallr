import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout.jsx'
import { StudyUiProvider } from './context/StudyUiContext.jsx'
import { DeckEditorPage } from './pages/DeckEditorPage.jsx'
import { DeckStatsPage } from './pages/DeckStatsPage.jsx'
import { GuidePage } from './pages/GuidePage.jsx'
import { HomePage } from './pages/HomePage.jsx'
import { NotesPage } from './pages/NotesPage.jsx'
import { ResultsPage } from './pages/ResultsPage.jsx'
import { StudyPage } from './pages/StudyPage.jsx'

function RootLayout() {
  return (
    <StudyUiProvider>
      <Layout>
        <Outlet />
      </Layout>
    </StudyUiProvider>
  )
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'notes', element: <NotesPage /> },
      { path: 'guide', element: <GuidePage /> },
      { path: 'decks/:deckId', element: <DeckEditorPage /> },
      { path: 'decks/:deckId/stats', element: <DeckStatsPage /> },
      { path: 'study/:deckId', element: <StudyPage /> },
      { path: 'results/:deckId', element: <ResultsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}

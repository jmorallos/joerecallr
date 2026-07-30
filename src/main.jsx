import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import './styles/global.css'

function PwaUpdateToast() {
  const [updateReady, setUpdateReady] = useState(false)
  const [doUpdate, setDoUpdate] = useState(null)

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateReady(true)
        setDoUpdate(() => () => updateSW(true))
      },
    })
  }, [])

  if (!updateReady) return null

  return (
    <div className="pwa-toast" role="status">
      <span>Update available</span>
      <button type="button" className="btn" onClick={() => doUpdate?.()}>
        Reload
      </button>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => setUpdateReady(false)}
      >
        Later
      </button>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <PwaUpdateToast />
  </StrictMode>,
)

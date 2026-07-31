import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { Analytics } from '@vercel/analytics/react'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import './styles/global.css'

async function initNativeShell() {
  if (!Capacitor.isNativePlatform()) return
  try {
    await StatusBar.setStyle({ style: Style.Light })
    await StatusBar.setBackgroundColor({ color: '#e8eef2' })
  } catch {
    /* StatusBar may be unavailable on some devices */
  }
}

function PwaUpdateToast() {
  const [updateReady, setUpdateReady] = useState(false)
  const [doUpdate, setDoUpdate] = useState(null)

  useEffect(() => {
    // Service worker updates are for the browser PWA, not the Capacitor shell.
    if (Capacitor.isNativePlatform()) return undefined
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

void initNativeShell()

const isNative = Capacitor.isNativePlatform()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <PwaUpdateToast />
    {!isNative && <Analytics />}
  </StrictMode>,
)

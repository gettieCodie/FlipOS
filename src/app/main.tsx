import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { duration, enterEase } from '../lib/motion'
import { App } from './App'
import './styles.css'
import './motion.css'

createRoot(document.getElementById('root')!).render(<StrictMode><MotionConfig reducedMotion="user" transition={{ duration: duration.standard, ease: enterEase }}><App /></MotionConfig></StrictMode>)

function syncMotionVisibility() {
  document.documentElement.toggleAttribute('data-motion-paused', document.hidden)
}
document.addEventListener('visibilitychange', syncMotionVisibility)
syncMotionVisibility()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.warn('Offline shell registration failed.', error)
  })
}
if (navigator.storage?.persist) void navigator.storage.persist().catch(() => false)

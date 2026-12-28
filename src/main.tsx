import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { initMockMode } from './api/mock'
import { evictOlderThan, hydrate } from './api/eventCache'
import { applyLayoutChoice } from './lib/layoutChoice'

// Honor ?mock=1 / ?mock=0 before the first render so settings are swapped in.
initMockMode()
// B-61: a phone that chose the desktop layout gets a 1280px viewport before the
// first render, so the mobile layout never flashes.
applyLayoutChoice()

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

// Load the persisted event cache first so a warm start paints from it, then drop
// anything past the evictable TTL. Never let a cache hiccup block the app.
hydrate()
  .then(() => evictOlderThan())
  .catch(() => {})
  .finally(render)

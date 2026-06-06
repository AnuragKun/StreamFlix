/*
  REACT ENTRY POINT
  
  This is the first JavaScript that runs. It:
  1. Imports the global CSS (index.css — our design system)
  2. Finds the <div id="root"> in index.html
  3. Renders the <App /> component inside it
  
  React "takes over" that div and manages everything inside it.
  When state changes, React efficiently updates only the parts
  of the page that need to change (no full page reloads).
*/

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

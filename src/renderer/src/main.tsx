import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import MiniBar from './components/MiniBar'
import './styles.css'

const isBar = window.location.hash === '#bar'
document.documentElement.classList.toggle('bar-mode', isBar)

createRoot(document.getElementById('root')!).render(<StrictMode>{isBar ? <MiniBar /> : <App />}</StrictMode>)

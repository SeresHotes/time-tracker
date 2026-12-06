import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'
import './install'
import './update'

createRoot(document.getElementById('root')!).render(<App />)

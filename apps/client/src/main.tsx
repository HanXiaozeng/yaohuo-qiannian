import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyDevSeed } from './dev/seed.ts'
import './styles/global.css'

applyDevSeed()

createRoot(document.getElementById('root')!).render(<App />)

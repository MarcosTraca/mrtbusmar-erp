/* Main entry point for the application - renders the root React component */
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import pb from './lib/pocketbase/client'
import { initSessionGrace } from './lib/sessionGrace'
import './main.css'

// Carência de 10 minutos ao fechar a aba (0.0.584 refinado):
// grava o timestamp do fechamento para permitir restauração da sessão no reabrir.
initSessionGrace(pb)

// @skip-protected: Do not remove. Required for React rendering.
createRoot(document.getElementById('root')!).render(<App />)

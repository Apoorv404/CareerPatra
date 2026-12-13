import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import ResumeDocument from './ResumeDocument'

// The server supplies one saved draft in an isolated browser page.
window.renderResume = async resume => {
  const root = createRoot(document.getElementById('root'))
  flushSync(() => root.render(<ResumeDocument {...resume} />))
  await document.fonts.ready
}

import { Heart, Sparkles } from 'lucide-react'
import { webLink } from './draft'

const supportUrl = webLink(import.meta.env.VITE_SUPPORT_URL || 'https://buymeachai.in/apoorv')

function Upcoming({ icon: Icon, className, children }) {
  return <button type="button" className={'upcoming ' + className} disabled title="Coming soon">
    <Icon aria-hidden="true" />{children}
    <small><span>Coming </span>soon</small>
  </button>
}

export function SupportButton() {
  if (supportUrl?.startsWith('https://')) {
    return <a className="upcoming support" href={supportUrl} target="_blank" rel="noopener noreferrer">
      <Heart aria-hidden="true" />Support me
    </a>
  }
  return <Upcoming icon={Heart} className="support">Support me</Upcoming>
}

export function ReviewButton({ onClick, disabled, onLogin }) {
  return <button type="button" className="review" onClick={onLogin || onClick} disabled={disabled || (!onLogin && !onClick)}
    aria-haspopup="dialog" title={onLogin ? 'Log in to review your résumé with AI' : !onClick ? 'AI review is unavailable' : undefined}>
    <Sparkles aria-hidden="true" />Review résumé with AI
  </button>
}

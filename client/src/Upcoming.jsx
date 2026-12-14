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

export function ReviewButton() {
  return <Upcoming icon={Sparkles} className="review">Submit for AI review</Upcoming>
}

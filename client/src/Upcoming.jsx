import { Heart, Sparkles } from 'lucide-react'

function Upcoming({ icon: Icon, className, children }) {
  return <button type="button" className={'upcoming ' + className} disabled title="Coming soon">
    <Icon aria-hidden="true" />{children}
    <small><span>Coming </span>soon</small>
  </button>
}

export function SupportButton() {
  return <Upcoming icon={Heart} className="support">Support me</Upcoming>
}

export function ReviewButton() {
  return <Upcoming icon={Sparkles} className="review">Submit for AI review</Upcoming>
}

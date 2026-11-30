import type { ElementType } from 'react'
import { Link } from 'react-router'
import { FaChevronRight } from 'react-icons/fa'

interface StatCardProps {
  label: string
  value: string
  sub: string
  icon: ElementType
  iconBg: string
  iconColor: string
  subColor?: string
  // Either makes the card clickable. `to` navigates to another route;
  // `onClick` runs in place (e.g. switching a tab on the same page).
  // Neither given keeps it a plain, non-interactive card.
  to?: string
  onClick?: () => void
}

export function StatCard({ label, value, sub, icon: Icon, iconBg, iconColor, subColor = 'text-gray-400', to, onClick }: StatCardProps) {
  const clickable = Boolean(to || onClick)

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold text-gray-900">{value}</p>
        <p className={`mt-1 text-xs font-medium ${subColor}`}>{sub}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon size={20} className={iconColor} />
        </div>
        {clickable && <FaChevronRight size={11} className="text-gray-300 transition-colors group-hover:text-gray-400" />}
      </div>
    </div>
  )

  const className = `group rounded-xl bg-white p-5 shadow-sm border border-gray-100 text-left w-full block${
    clickable ? ' transition-all hover:border-blue-200 hover:shadow-md cursor-pointer' : ''
  }`

  if (to) {
    return <Link to={to} className={className}>{content}</Link>
  }
  if (onClick) {
    return <button type="button" onClick={onClick} className={className}>{content}</button>
  }
  return <div className={className}>{content}</div>
}

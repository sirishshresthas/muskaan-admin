'use client'

import { usePathname } from 'next/navigation'
import { Bell, Menu } from 'lucide-react'
import { useAuth } from '@/src/components/AuthProvider'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/clinics': 'Clinics',
  '/clinics/new': 'New Clinic',
  '/users': 'Users',
  '/usage': 'AI Usage',
  '/audit': 'Audit Log',
}

function getTitle(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname]
  if (pathname.startsWith('/clinics/')) return 'Clinic Detail'
  return 'Muskaan Admin'
}

interface TopbarProps {
  onMenuClick: () => void
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const pathname = usePathname()
  const { profile } = useAuth()
  const title = getTitle(pathname)
  const initials = profile?.displayName
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?'

  return (
    <header className="h-16 border-b border-white/[0.07] flex items-center justify-between px-5 flex-shrink-0">
      <div className="flex items-center gap-3">
        <button
          className="lg:hidden text-white/40 hover:text-white"
          onClick={onMenuClick}
        >
          <Menu size={20} />
        </button>
        <h1 className="text-base font-semibold text-white">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <button className="text-white/30 hover:text-white/60 transition-colors">
          <Bell size={18} />
        </button>
        <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center text-xs text-blue-400 font-medium">
          {initials}
        </div>
      </div>
    </header>
  )
}

'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'firebase/auth'
import { auth } from '@/src/lib/firebase'
import { useAuth } from '@/src/components/AuthProvider'
import {
  LayoutDashboard,
  Building2,
  Users,
  Brain,
  LogOut,
  X,
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/clinics', label: 'Clinics', icon: Building2 },
  { href: '/users', label: 'Users', icon: Users },
  { href: '/usage', label: 'AI Usage', icon: Brain },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { profile } = useAuth()

  async function handleSignOut() {
    await signOut(auth)
    router.push('/login')
  }

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-40 h-full w-60 flex flex-col
          bg-[#07090F] border-r border-white/[0.07]
          transition-transform duration-200 ease-in-out
          ${open ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:static lg:z-auto
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="Muskaan" width={28} height={28} className="rounded-lg flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-white">Muskaan</span>
              <span className="text-[10px] text-white/30">Where Smiles Grow</span>
            </div>
          </div>
          <button
            className="lg:hidden text-white/40 hover:text-white"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors
                  ${isActive
                    ? 'bg-blue-600/15 text-blue-400 font-medium'
                    : 'text-white/50 hover:text-white hover:bg-white/[0.05]'
                  }
                `}
              >
                <Icon size={16} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* User + Sign out */}
        <div className="px-3 pb-4 border-t border-white/[0.07] pt-3">
          <div className="flex items-center gap-3 px-3 py-2 mb-1">
            <div className="w-8 h-8 rounded-full bg-blue-600/20 border border-blue-600/30 flex items-center justify-center text-xs text-blue-400 font-medium flex-shrink-0">
              {profile?.displayName?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0">
              <p className="text-sm text-white truncate">{profile?.displayName || 'Super Admin'}</p>
              <p className="text-xs text-white/40 truncate">{profile?.email || ''}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 px-3 py-2 w-full rounded-lg text-sm text-white/40 hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  )
}

'use client'

import dynamic from 'next/dynamic'
import { Toaster } from '@/components/ui/sonner'

// Load AuthProvider only on the client — Firebase client SDK is browser-only
const AuthProvider = dynamic(
  () => import('./AuthProvider').then(m => m.AuthProvider),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#07090F] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    ),
  }
)

export default function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <Toaster theme="dark" />
    </AuthProvider>
  )
}

'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '@/src/lib/firebase'
import { useAuth } from '@/src/components/AuthProvider'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function LoginPage() {
  const router = useRouter()
  const { user, profile, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && user && profile?.role === 'super_admin') {
      router.push('/dashboard')
    }
  }, [user, profile, loading, router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password)
      const snap = await getDoc(doc(db, 'users', credential.user.uid))
      const data = snap.data()
      if (!data || data.role !== 'super_admin') {
        await signOut(auth)
        setError('Access denied — super admin credentials required')
        return
      }
      router.push('/dashboard')
    } catch (err: any) {
      const code = err?.code || ''
      if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setError('Invalid email or password')
      } else {
        setError('Login failed. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07090F] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#07090F] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center gap-2 mb-8">
          <Image src="/logo.png" alt="Muskaan" width={48} height={48} className="rounded-xl" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-semibold text-white">Muskaan</span>
            <span className="text-xs text-white/40">Admin</span>
          </div>
          <p className="text-xs text-white/30">Where Smiles Grow</p>
        </div>

        <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-8">
          <h1 className="text-lg font-semibold text-white mb-1">Sign in</h1>
          <p className="text-sm text-white/40 mb-6">Platform Operations Portal</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-white/70 text-sm">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@muskaan.com"
                required
                className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20 focus:border-blue-600/50 focus:ring-blue-600/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-white/70 text-sm">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20 focus:border-blue-600/50 focus:ring-blue-600/20"
              />
            </div>

            {error && (
              <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white border-0"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-white/20 mt-6">
          Platform Operations
        </p>
      </div>
    </div>
  )
}

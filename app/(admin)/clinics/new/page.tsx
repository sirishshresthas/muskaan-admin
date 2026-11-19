'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { apiPost } from '@/src/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { CheckCircle2, Copy, Check } from 'lucide-react'

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
}

export default function NewClinicPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    name: '',
    slug: '',
    city: '',
    country: '',
    subscription: 'trial',
    trialEndsAt: '',
    adminEmail: '',
    adminDisplayName: '',
  })
  const [slugManual, setSlugManual] = useState(false)
  const [slugError, setSlugError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<{ practiceId: string; adminEmail: string; tempPassword: string } | null>(null)
  const [copied, setCopied] = useState(false)

  function set(key: string, value: string) {
    setForm(f => {
      const next = { ...f, [key]: value }
      if (key === 'name' && !slugManual) {
        next.slug = slugify(value)
      }
      return next
    })
  }

  async function validateSlug() {
    if (!form.slug) return
    if (!/^[a-z0-9-]+$/.test(form.slug)) {
      setSlugError('Only lowercase letters, numbers, and hyphens')
      return
    }
    try {
      const snap = await getDoc(doc(db, 'practices', form.slug))
      if (snap.exists()) {
        setSlugError('This slug is already taken')
      } else {
        setSlugError('')
      }
    } catch {
      setSlugError('')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (slugError) return
    setSubmitting(true)
    try {
      const res = await apiPost('/api/admin/create-clinic', {
        name: form.name,
        slug: form.slug,
        city: form.city || undefined,
        country: form.country || undefined,
        subscription: form.subscription,
        trialEndsAt: form.subscription === 'trial' && form.trialEndsAt ? form.trialEndsAt : undefined,
        adminEmail: form.adminEmail,
        adminDisplayName: form.adminDisplayName || undefined,
      })
      setSuccess({ practiceId: form.slug, adminEmail: form.adminEmail, tempPassword: res.tempPassword })
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <div className="max-w-lg mx-auto">
        <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-8">
          <div className="flex justify-center mb-4">
            <CheckCircle2 size={40} className="text-emerald-400" />
          </div>
          <h2 className="text-lg font-semibold text-white mb-1 text-center">Clinic Created</h2>
          <p className="text-sm text-white/40 mb-6 text-center">
            Share the admin credentials below with the clinic admin.
          </p>

          <div className="space-y-3 mb-6">
            <div className="flex justify-between items-center text-sm">
              <span className="text-white/40">Clinic ID</span>
              <span className="font-mono text-white">{success.practiceId}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-white/40">URL</span>
              <span className="font-mono text-white/60 text-xs">{success.practiceId}.muskaan.com</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-white/40">Admin email</span>
              <span className="text-white">{success.adminEmail}</span>
            </div>
          </div>

          <div className="bg-white/[0.04] border border-white/[0.07] rounded-xl p-4 mb-6">
            <p className="text-xs text-white/40 mb-2">Temporary Password</p>
            <div className="flex items-center gap-2">
              <span className="flex-1 font-mono text-white tracking-wider">{success.tempPassword}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(success.tempPassword)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
                className="text-white/40 hover:text-white transition-colors"
                title="Copy password"
              >
                {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
              </button>
            </div>
            <p className="text-xs text-white/25 mt-2">Ask the admin to change this after first login.</p>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={() => router.push(`/clinics/${success.practiceId}`)}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white border-0"
            >
              View Clinic
            </Button>
            <Button
              onClick={() => router.push('/clinics')}
              variant="outline"
              className="flex-1 border-white/10 text-white/50 hover:text-white hover:bg-white/5"
            >
              All Clinics
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-6">
        <h2 className="text-base font-semibold text-white mb-5">Create New Clinic</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-white/70 text-sm">Practice Name *</Label>
            <Input
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="Valley Dental Clinic"
              required
              className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/70 text-sm">Slug / Subdomain *</Label>
            <Input
              value={form.slug}
              onChange={e => {
                setSlugManual(true)
                set('slug', e.target.value)
              }}
              onBlur={validateSlug}
              placeholder="valley-dental"
              required
              pattern="[a-z0-9-]+"
              className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20 font-mono"
            />
            {form.slug && !slugError && (
              <p className="text-xs text-white/30">{form.slug}.muskaan.com</p>
            )}
            {slugError && <p className="text-xs text-red-400">{slugError}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">City</Label>
              <Input
                value={form.city}
                onChange={e => set('city', e.target.value)}
                placeholder="Kathmandu"
                className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">Country</Label>
              <Input
                value={form.country}
                onChange={e => set('country', e.target.value)}
                placeholder="Nepal"
                className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/70 text-sm">Subscription</Label>
            <Select value={form.subscription} onValueChange={v => set('subscription', v)}>
              <SelectTrigger className="bg-white/[0.04] border-white/[0.07] text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="active">Active</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.subscription === 'trial' && (
            <div className="space-y-1.5">
              <Label className="text-white/70 text-sm">Trial Ends Date</Label>
              <Input
                type="date"
                value={form.trialEndsAt}
                onChange={e => set('trialEndsAt', e.target.value)}
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
          )}

          <div className="border-t border-white/[0.06] pt-4">
            <p className="text-xs text-white/30 uppercase tracking-wider mb-3">Admin Account</p>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-white/70 text-sm">Admin Full Name</Label>
                <Input
                  value={form.adminDisplayName}
                  onChange={e => set('adminDisplayName', e.target.value)}
                  placeholder="Dr. Smith"
                  className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-white/70 text-sm">Admin Email *</Label>
                <Input
                  type="email"
                  value={form.adminEmail}
                  onChange={e => set('adminEmail', e.target.value)}
                  placeholder="admin@clinic.com"
                  required
                  className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
                />
                <p className="text-xs text-white/30">
                  A temporary password will be generated for you to share with the admin.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="submit"
              disabled={submitting || !!slugError}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white border-0"
            >
              {submitting ? 'Creating…' : 'Create Clinic'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/clinics')}
              className="border-white/10 text-white/50 hover:text-white hover:bg-white/5"
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

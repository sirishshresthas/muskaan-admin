'use client'

import { useEffect, useRef, useState } from 'react'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import { db, storage } from '@/src/lib/firebase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { ImageIcon, Loader2, Upload } from 'lucide-react'

interface Props {
  clinicId: string
}

export function BrandingTab({ clinicId }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [logoUrl, setLogoUrl]           = useState<string | null>(null)
  const [brandColor, setBrandColor]     = useState('#2563EB')
  const [welcomeMessage, setWelcomeMessage] = useState('')

  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [saving, setSaving]                 = useState(false)
  const [loaded, setLoaded]                 = useState(false)

  // ── load on mount ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!clinicId) return
    getDoc(doc(db, 'practices', clinicId)).then(snap => {
      if (!snap.exists()) return
      const data = snap.data()
      setLogoUrl(data.logoUrl ?? null)
      setBrandColor(data.brandColor ?? '#2563EB')
      setWelcomeMessage(data.welcomeMessage ?? '')
      setLoaded(true)
    })
  }, [clinicId])

  // ── logo upload ─────────────────────────────────────────────────────────────
  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const storageRef = ref(storage, `practices/${clinicId}/logo`)
    const task = uploadBytesResumable(storageRef, file)

    setUploadProgress(0)

    task.on(
      'state_changed',
      snapshot => {
        setUploadProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100))
      },
      err => {
        toast.error('Upload failed: ' + err.message)
        setUploadProgress(null)
      },
      async () => {
        const url = await getDownloadURL(task.snapshot.ref)
        await setDoc(doc(db, 'practices', clinicId), { logoUrl: url }, { merge: true })
        setLogoUrl(url)
        setUploadProgress(null)
        toast.success('Logo updated')
        // reset so the same file can be re-selected if needed
        if (fileInputRef.current) fileInputRef.current.value = ''
      }
    )
  }

  // ── save brand color + welcome message ──────────────────────────────────────
  async function handleSave() {
    setSaving(true)
    try {
      await setDoc(
        doc(db, 'practices', clinicId),
        { brandColor, welcomeMessage },
        { merge: true }
      )
      toast.success('Branding saved')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-16 bg-white/[0.04] rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-lg">

      {/* ── Logo ── */}
      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-medium text-white">Clinic Logo</h3>

        <div className="flex items-center gap-4">
          {/* Preview */}
          <div className="w-16 h-16 rounded-xl bg-white/[0.06] border border-white/[0.07] flex items-center justify-center flex-shrink-0 overflow-hidden">
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
            ) : (
              <ImageIcon size={24} className="text-white/20" />
            )}
          </div>

          <div className="flex-1 space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            {uploadProgress !== null ? (
              <div className="space-y-1.5">
                <div className="h-1.5 bg-white/[0.07] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-xs text-white/40">{uploadProgress}% uploading…</p>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="border-white/10 text-white/50 hover:text-white hover:bg-white/5 gap-2"
              >
                <Upload size={13} />
                {logoUrl ? 'Replace logo' : 'Upload logo'}
              </Button>
            )}

            <p className="text-xs text-white/20">PNG, JPG or WebP · max 2 MB recommended</p>
          </div>
        </div>
      </div>

      {/* ── Brand color + welcome message ── */}
      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-medium text-white">Brand Settings</h3>

        {/* Color picker */}
        <div className="space-y-2">
          <Label className="text-white/50 text-xs">Brand Color</Label>
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-white/[0.07] flex-shrink-0 cursor-pointer">
              <input
                type="color"
                value={brandColor}
                onChange={e => setBrandColor(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                title="Pick brand color"
              />
              <div className="w-full h-full rounded-lg" style={{ background: brandColor }} />
            </div>
            <code className="text-sm text-white/70 font-mono">{brandColor}</code>
            <p className="text-xs text-white/20 ml-auto">
              Used for the login page gradient and primary button
            </p>
          </div>
        </div>

        {/* Welcome message */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-white/50 text-xs">Welcome Message</Label>
            <span className="text-xs text-white/20">{welcomeMessage.length}/120</span>
          </div>
          <Input
            value={welcomeMessage}
            onChange={e => setWelcomeMessage(e.target.value.slice(0, 120))}
            placeholder="Sign in to your practice portal"
            className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20"
          />
          <p className="text-xs text-white/20">
            Shown below the clinic name on the branded login page
          </p>
        </div>

        <div className="pt-1">
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-500 text-white border-0 gap-2"
          >
            {saving && <Loader2 size={13} className="animate-spin" />}
            {saving ? 'Saving…' : 'Save Branding'}
          </Button>
        </div>
      </div>

      {/* ── Live preview hint ── */}
      <div className="bg-white/[0.015] border border-white/[0.05] rounded-xl px-4 py-3">
        <p className="text-xs text-white/30">
          Changes take effect immediately when clinic staff next visit{' '}
          <span className="font-mono text-white/40">{clinicId}.muskaan.com.np</span>
        </p>
      </div>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { AppUser } from '@/src/types'
import { apiPost } from '@/src/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Plus, Users } from 'lucide-react'

function Badge({ status }: { status: string }) {
  const c: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    deactivated: 'bg-red-500/10 text-red-400 border-red-500/20',
  }
  return (
    <span className={`text-xs border rounded-full px-2 py-0.5 ${c[status] || 'bg-white/5 text-white/40 border-white/10'}`}>
      {status}
    </span>
  )
}

export default function UsersPage() {
  const [users, setUsers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteForm, setInviteForm] = useState({ email: '', displayName: '' })
  const [inviting, setInviting] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const snap = await getDocs(
        query(collection(db, 'users'), where('role', '==', 'super_admin'))
      )
      setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() } as AppUser)))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleInvite() {
    setInviting(true)
    try {
      await apiPost('/api/admin/create-superadmin', inviteForm)
      toast.success('Super admin invited. Password reset email sent.')
      setInviteOpen(false)
      setInviteForm({ email: '', displayName: '' })
      await load()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setInviting(false)
    }
  }

  async function handleDeactivate(uid: string) {
    try {
      await apiPost('/api/admin/set-user-status', { uid, status: 'deactivated' })
      toast.success('User deactivated')
      await load()
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button
          onClick={() => setInviteOpen(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white border-0 h-9 text-sm gap-2"
        >
          <Plus size={15} />
          Invite Super Admin
        </Button>
      </div>

      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-12 bg-white/[0.04] rounded-lg animate-pulse" />)}
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={32} className="text-white/20 mx-auto mb-3" />
            <p className="text-sm text-white/30">No super admins found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.07]">
                  {['Name', 'Email', 'Status', 'Created', 'Last Login', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-xs text-white/30 font-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {users.map(u => (
                  <tr key={u.uid} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-3 text-white">{u.displayName}</td>
                    <td className="px-5 py-3 text-white/50 text-xs">{u.email}</td>
                    <td className="px-5 py-3"><Badge status={u.status} /></td>
                    <td className="px-5 py-3 text-white/30 text-xs">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-white/30 text-xs">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-5 py-3">
                      {u.status === 'active' && (
                        <button
                          onClick={() => handleDeactivate(u.uid)}
                          className="text-xs text-red-400 hover:text-red-300 transition-colors"
                        >
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="bg-[#0f1117] border-white/[0.07] text-white">
          <DialogHeader>
            <DialogTitle>Invite Super Admin</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Full Name *</Label>
              <Input
                value={inviteForm.displayName}
                onChange={e => setInviteForm(f => ({ ...f, displayName: e.target.value }))}
                placeholder="John Smith"
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Email *</Label>
              <Input
                type="email"
                value={inviteForm.email}
                onChange={e => setInviteForm(f => ({ ...f, email: e.target.value }))}
                placeholder="admin@muskaan.com"
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <p className="text-xs text-white/30">
              A password reset email will be sent to this address.
            </p>
            <div className="flex gap-3 justify-end pt-2">
              <Button variant="outline" onClick={() => setInviteOpen(false)} className="border-white/10 text-white/50">
                Cancel
              </Button>
              <Button
                onClick={handleInvite}
                disabled={inviting || !inviteForm.email || !inviteForm.displayName}
                className="bg-blue-600 hover:bg-blue-500 text-white border-0"
              >
                {inviting ? 'Inviting…' : 'Send Invite'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

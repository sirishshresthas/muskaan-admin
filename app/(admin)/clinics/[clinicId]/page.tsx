'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  startAfter,
} from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { Practice, AppUser, AiUsage, AuditLog } from '@/src/types'
import { apiPost } from '@/src/lib/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { toast } from 'sonner'
import { Edit2, ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react'
import { BrandingTab } from '@/src/components/BrandingTab'

function Badge({ status }: { status: string }) {
  const c: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    trial: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    suspended: 'bg-red-500/10 text-red-400 border-red-500/20',
    pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    deactivated: 'bg-red-500/10 text-red-400 border-red-500/20',
    super_admin: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    admin: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    doctor: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    dentist: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    staff: 'bg-white/5 text-white/50 border-white/10',
  }
  return (
    <span className={`text-xs border rounded-full px-2 py-0.5 ${c[status] || 'bg-white/5 text-white/40 border-white/10'}`}>
      {status}
    </span>
  )
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.05] rounded-xl p-4">
      <p className="text-xs text-white/40 mb-1">{label}</p>
      <p className="text-xl font-semibold text-white">{value}</p>
    </div>
  )
}

export default function ClinicDetailPage({ params }: { params: Promise<{ clinicId: string }> }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [clinicId, setClinicId] = useState('')
  const [practice, setPractice] = useState<Practice | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState(searchParams.get('tab') || 'overview')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState<Partial<Practice>>({})
  const [saving, setSaving] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<null | 'suspend' | 'reactivate'>(null)

  // Tab data
  const [users, setUsers] = useState<AppUser[]>([])
  const [aiUsage, setAiUsage] = useState<AiUsage[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [patientCount, setPatientCount] = useState(0)
  const [apptCount, setApptCount] = useState(0)
  const [auditLastDoc, setAuditLastDoc] = useState<any>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  // Add user form
  const [addUserOpen, setAddUserOpen] = useState(false)
  const [addUserForm, setAddUserForm] = useState({ email: '', displayName: '', role: 'doctor', phone: '' })
  const [addingUser, setAddingUser] = useState(false)
  const [createdPassword, setCreatedPassword] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Reset password dialog
  const [resetTarget, setResetTarget] = useState<AppUser | null>(null)
  const [resetting, setResetting] = useState(false)
  const [resetPassword, setResetPassword] = useState<string | null>(null)
  const [resetCopied, setResetCopied] = useState(false)

  // Edit user dialog
  const [editUserTarget, setEditUserTarget] = useState<AppUser | null>(null)
  const [editUserForm, setEditUserForm] = useState({ displayName: '', email: '', role: '', phone: '', nmcNumber: '' })
  const [savingUser, setSavingUser] = useState(false)

  // AI usage date range
  const [aiRange, setAiRange] = useState('30d')

  useEffect(() => {
    params.then(p => setClinicId(p.clinicId))
  }, [params])

  useEffect(() => {
    if (!clinicId) return
    loadPractice()
  }, [clinicId])

  useEffect(() => {
    if (!clinicId) return
    if (tab === 'users') loadUsers()
    if (tab === 'usage') loadAiUsage()
    if (tab === 'audit') loadAudit()
    if (tab === 'overview') loadOverview()
  }, [tab, clinicId, aiRange])

  async function loadPractice() {
    setLoading(true)
    try {
      const snap = await getDoc(doc(db, 'practices', clinicId))
      if (snap.exists()) {
        const data = { id: snap.id, ...snap.data() } as Practice
        setPractice(data)
        setEditForm(data)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function loadOverview() {
    if (!clinicId) return
    try {
      const [pSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'patients'), where('practiceId', '==', clinicId))),
        getDocs(query(collection(db, 'appointments'), where('practiceId', '==', clinicId))),
      ])
      setPatientCount(pSnap.size)
      setApptCount(aSnap.size)
    } catch {}
  }

  async function loadUsers() {
    try {
      const snap = await getDocs(query(collection(db, 'users'), where('practiceId', '==', clinicId)))
      setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() } as AppUser)))
    } catch (e) { console.error(e) }
  }

  async function loadAiUsage() {
    const days = aiRange === '7d' ? 7 : aiRange === '90d' ? 90 : 30
    const from = new Date()
    from.setDate(from.getDate() - days)
    try {
      const snap = await getDocs(
        query(
          collection(db, 'aiUsage'),
          where('practiceId', '==', clinicId),
          where('createdAt', '>=', from.toISOString()),
          orderBy('createdAt', 'desc')
        )
      )
      setAiUsage(snap.docs.map(d => ({ id: d.id, ...d.data() } as AiUsage)))
    } catch (e) { console.error(e) }
  }

  async function loadAudit(append = false) {
    try {
      let q = query(
        collection(db, 'auditLogs'),
        where('practiceId', '==', clinicId),
        orderBy('timestamp', 'desc'),
        limit(50)
      )
      if (append && auditLastDoc) {
        q = query(
          collection(db, 'auditLogs'),
          where('practiceId', '==', clinicId),
          orderBy('timestamp', 'desc'),
          startAfter(auditLastDoc),
          limit(50)
        )
      }
      setLoadingMore(append)
      const snap = await getDocs(q)
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog))
      setAuditLogs(prev => append ? [...prev, ...logs] : logs)
      setAuditLastDoc(snap.docs[snap.docs.length - 1] || null)
      setHasMore(snap.docs.length === 50)
    } catch (e) { console.error(e) } finally {
      setLoadingMore(false)
    }
  }

  async function handleSave() {
    if (!practice || !clinicId) return
    setSaving(true)
    try {
      await apiPost('/api/admin/update-clinic', {
        practiceId: clinicId,
        name: editForm.name,
        city: editForm.city,
        country: editForm.country,
        phone: editForm.phone,
        email: editForm.email,
        subscription: editForm.subscription,
        trialEndsAt: editForm.trialEndsAt,
      })
      toast.success('Clinic updated')
      setEditing(false)
      await loadPractice()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(status: 'active' | 'suspended') {
    try {
      await apiPost('/api/admin/set-practice-status', { practiceId: clinicId, status })
      toast.success(status === 'suspended' ? 'Clinic suspended' : 'Clinic reactivated')
      setConfirmDialog(null)
      await loadPractice()
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  async function handleAddUser() {
    setAddingUser(true)
    try {
      const res = await apiPost('/api/admin/create-user', {
        practiceId: clinicId,
        email: addUserForm.email,
        displayName: addUserForm.displayName,
        role: addUserForm.role,
        phone: addUserForm.phone || undefined,
      })
      setCreatedPassword(res.tempPassword)
      await loadUsers()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setAddingUser(false)
    }
  }

  async function handleResetPassword() {
    if (!resetTarget) return
    setResetting(true)
    try {
      const res = await apiPost('/api/admin/reset-user-password', { uid: resetTarget.uid })
      setResetPassword(res.tempPassword)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setResetting(false)
    }
  }

  function closeResetDialog() {
    setResetTarget(null)
    setResetPassword(null)
    setResetCopied(false)
  }

  function openEditUser(u: AppUser) {
    setEditUserTarget(u)
    setEditUserForm({
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      phone: u.phone || '',
      nmcNumber: u.nmcNumber || '',
    })
  }

  async function handleEditUser() {
    if (!editUserTarget) return
    setSavingUser(true)
    try {
      await apiPost('/api/admin/update-user', {
        uid: editUserTarget.uid,
        displayName: editUserForm.displayName,
        email: editUserForm.email,
        role: editUserForm.role,
        phone: editUserForm.phone,
        nmcNumber: editUserForm.nmcNumber,
      })
      toast.success('User updated')
      setEditUserTarget(null)
      await loadUsers()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSavingUser(false)
    }
  }

  function closeAddUserDialog() {
    setAddUserOpen(false)
    setCreatedPassword(null)
    setCopied(false)
    setAddUserForm({ email: '', displayName: '', role: 'doctor', phone: '' })
  }

  async function handleUserStatus(uid: string, status: 'active' | 'deactivated') {
    try {
      await apiPost('/api/admin/set-user-status', { uid, status })
      toast.success(`User ${status === 'deactivated' ? 'deactivated' : 'activated'}`)
      await loadUsers()
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  // AI usage chart data
  const aiDailyMap: Record<string, Record<string, number>> = {}
  for (const u of aiUsage) {
    const day = u.createdAt?.slice(0, 10)
    if (!day) continue
    if (!aiDailyMap[day]) aiDailyMap[day] = {}
    aiDailyMap[day][u.feature] = (aiDailyMap[day][u.feature] || 0) + (u.estimatedCostUSD || 0)
  }
  const aiChartData = Object.entries(aiDailyMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, features]) => ({ date: date.slice(5), ...features }))

  const totalCost = aiUsage.reduce((s, u) => s + (u.estimatedCostUSD || 0), 0)
  const doctors = users.filter(u => u.role === 'doctor' || u.role === 'dentist').length
  const staff = users.filter(u => !['super_admin', 'admin', 'doctor', 'dentist'].includes(u.role)).length

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-20 bg-white/[0.04] rounded-2xl animate-pulse" />
        <div className="h-48 bg-white/[0.04] rounded-2xl animate-pulse" />
      </div>
    )
  }

  if (!practice) {
    return (
      <div className="text-center py-20 text-white/30">Clinic not found</div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-white/[0.07] flex items-center justify-center flex-shrink-0 overflow-hidden">
              {practice.logoUrl ? (
                <img src={practice.logoUrl} alt={practice.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg font-bold text-white/20">{practice.name.charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h2 className="text-lg font-semibold text-white">{practice.name}</h2>
                <Badge status={practice.subscription} />
              </div>
              <p className="text-sm text-white/30 font-mono">{practice.id}</p>
              <p className="text-xs text-white/20 mt-1">
                Created {new Date(practice.createdAt).toLocaleDateString()}
                {practice.city && ` · ${practice.city}${practice.country ? `, ${practice.country}` : ''}`}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditing(!editing)}
            className="border-white/10 text-white/50 hover:text-white hover:bg-white/5 gap-2"
          >
            <Edit2 size={13} />
            {editing ? 'Cancel' : 'Edit'}
          </Button>
        </div>

        {editing && (
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-5">
            {[
              { key: 'name', label: 'Name' },
              { key: 'city', label: 'City' },
              { key: 'country', label: 'Country' },
              { key: 'phone', label: 'Phone' },
              { key: 'email', label: 'Email' },
            ].map(({ key, label }) => (
              <div key={key} className="space-y-1">
                <Label className="text-white/50 text-xs">{label}</Label>
                <Input
                  value={(editForm as any)[key] || ''}
                  onChange={e => setEditForm(f => ({ ...f, [key]: e.target.value }))}
                  className="bg-white/[0.04] border-white/[0.07] text-white h-8 text-sm"
                />
              </div>
            ))}
            <div className="space-y-1">
              <Label className="text-white/50 text-xs">Subscription</Label>
              <Select
                value={editForm.subscription}
                onValueChange={v => setEditForm(f => ({ ...f, subscription: v as any }))}
              >
                <SelectTrigger className="bg-white/[0.04] border-white/[0.07] text-white h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editForm.subscription === 'trial' && (
              <div className="space-y-1">
                <Label className="text-white/50 text-xs">Trial Ends Date</Label>
                <Input
                  type="date"
                  value={editForm.trialEndsAt || ''}
                  onChange={e => setEditForm(f => ({ ...f, trialEndsAt: e.target.value }))}
                  className="bg-white/[0.04] border-white/[0.07] text-white h-8 text-sm"
                />
              </div>
            )}
            <div className="col-span-2 flex justify-end">
              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-500 text-white border-0 h-8 text-sm"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-white/[0.025] border border-white/[0.07] p-1 h-auto">
          {['overview', 'users', 'usage', 'audit', 'branding'].map(t => (
            <TabsTrigger
              key={t}
              value={t}
              className="capitalize text-sm data-[state=active]:bg-blue-600/20 data-[state=active]:text-blue-400"
            >
              {t === 'usage' ? 'AI Usage' : t === 'audit' ? 'Audit Log' : t.charAt(0).toUpperCase() + t.slice(1)}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Patients" value={patientCount} />
            <StatCard label="Appointments" value={apptCount} />
            <StatCard label="Doctors" value={doctors} />
            <StatCard label="Staff" value={staff} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-4">AI Usage This Month</h3>
              {aiChartData.length === 0 ? (
                <p className="text-sm text-white/30">No AI usage data</p>
              ) : (
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={aiChartData} barSize={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#0f1117', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, color: '#fff', fontSize: 12 }} />
                    <Bar dataKey="chart_note" stackId="a" fill="#2563EB" name="Chart Note" />
                    <Bar dataKey="xray_analysis" stackId="a" fill="#7c3aed" name="X-Ray" />
                    <Bar dataKey="transcription" stackId="a" fill="#059669" name="Transcription" />
                    <Bar dataKey="treatment_plan" stackId="a" fill="#d97706" name="Treatment Plan" />
                    <Bar dataKey="ai_chat" stackId="a" fill="#dc2626" radius={[2, 2, 0, 0]} name="AI Chat" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-3">Est. Cost This Month</h3>
              <p className="text-3xl font-semibold text-white">${totalCost.toFixed(2)}</p>
            </div>
          </div>
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="mt-4">
          <div className="flex justify-end mb-3">
            <Button
              onClick={() => setAddUserOpen(true)}
              className="bg-blue-600 hover:bg-blue-500 text-white border-0 h-8 text-sm"
            >
              Add User
            </Button>
          </div>
          <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {['Name', 'Email', 'Role', 'Status', 'Last Login', ''].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs text-white/30 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {users.length === 0 ? (
                    <tr><td colSpan={6} className="px-5 py-8 text-center text-white/30 text-sm">No users</td></tr>
                  ) : users.map(u => (
                    <tr key={u.uid} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3 text-white">{u.displayName}</td>
                      <td className="px-5 py-3 text-white/50 text-xs">{u.email}</td>
                      <td className="px-5 py-3"><Badge status={u.role} /></td>
                      <td className="px-5 py-3"><Badge status={u.status} /></td>
                      <td className="px-5 py-3 text-white/30 text-xs">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger className="text-white/20 hover:text-white/60 transition-colors p-1 rounded">
                            <MoreHorizontal size={15} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-[#0f1117] border-white/[0.07] text-white min-w-[160px]">
                            <DropdownMenuItem
                              onClick={() => openEditUser(u)}
                              className="text-sm cursor-pointer hover:bg-white/5 focus:bg-white/5"
                            >
                              Edit info
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setResetTarget(u)}
                              className="text-sm cursor-pointer hover:bg-white/5 focus:bg-white/5"
                            >
                              Reset password
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-white/[0.06]" />
                            {u.status === 'active' ? (
                              <DropdownMenuItem
                                onClick={() => handleUserStatus(u.uid, 'deactivated')}
                                className="text-sm text-red-400 cursor-pointer hover:bg-white/5 focus:bg-white/5"
                              >
                                Deactivate
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleUserStatus(u.uid, 'active')}
                                className="text-sm text-emerald-400 cursor-pointer hover:bg-white/5 focus:bg-white/5"
                              >
                                Activate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* AI Usage Tab */}
        <TabsContent value="usage" className="mt-4 space-y-4">
          <div className="flex gap-1">
            {['7d', '30d', '90d'].map(r => (
              <button
                key={r}
                onClick={() => setAiRange(r)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${aiRange === r ? 'bg-blue-600/15 text-blue-400' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
              >
                Last {r}
              </button>
            ))}
          </div>
          <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {['Date', 'Feature', 'Type', 'Model', 'Tokens', 'Audio', 'Cost'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs text-white/30 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {aiUsage.length === 0 ? (
                    <tr><td colSpan={7} className="px-5 py-8 text-center text-white/30 text-sm">No AI usage data</td></tr>
                  ) : (
                    <>
                      {aiUsage.map(u => (
                        <tr key={u.id} className="hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 text-white/40 text-xs">{u.createdAt?.slice(0, 10)}</td>
                          <td className="px-4 py-2.5 text-white/70 font-mono text-xs">{u.feature}</td>
                          <td className="px-4 py-2.5"><Badge status={u.type} /></td>
                          <td className="px-4 py-2.5 text-white/40 text-xs font-mono">{u.model}</td>
                          <td className="px-4 py-2.5 text-white/60 text-xs">
                            {u.inputTokens || u.outputTokens
                              ? `${(u.inputTokens || 0).toLocaleString()} / ${(u.outputTokens || 0).toLocaleString()}`
                              : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-white/60 text-xs">
                            {u.audioDurationSeconds ? `${(u.audioDurationSeconds / 60).toFixed(1)}m` : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-white">${(u.estimatedCostUSD || 0).toFixed(4)}</td>
                        </tr>
                      ))}
                      <tr className="bg-white/[0.03] border-t border-white/[0.07]">
                        <td colSpan={6} className="px-4 py-2.5 text-sm font-medium text-white/60">Total</td>
                        <td className="px-4 py-2.5 text-sm font-semibold text-white">${totalCost.toFixed(4)}</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Branding Tab */}
        <TabsContent value="branding" className="mt-4">
          {clinicId && <BrandingTab clinicId={clinicId} />}
        </TabsContent>

        {/* Audit Tab */}
        <TabsContent value="audit" className="mt-4">
          <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {['Timestamp', 'Actor', 'Role', 'Action', 'Resource', 'Label'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs text-white/30 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {auditLogs.length === 0 ? (
                    <tr><td colSpan={6} className="px-5 py-8 text-center text-white/30 text-sm">No audit events</td></tr>
                  ) : auditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5 text-white/30 text-xs">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-white/70">{log.actorName}</td>
                      <td className="px-4 py-2.5"><Badge status={log.actorRole} /></td>
                      <td className="px-4 py-2.5 text-blue-400 font-mono text-xs">{log.action}</td>
                      <td className="px-4 py-2.5 text-white/40 text-xs">{log.resourceType}</td>
                      <td className="px-4 py-2.5 text-white/50 text-xs">{log.resourceLabel || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {hasMore && (
              <div className="px-5 py-3 border-t border-white/[0.07]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadAudit(true)}
                  disabled={loadingMore}
                  className="border-white/10 text-white/50 hover:text-white hover:bg-white/5"
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Danger Zone */}
      <details className="group">
        <summary className="flex items-center gap-2 cursor-pointer text-sm text-white/30 hover:text-white/50 transition-colors list-none">
          <ChevronDown size={14} className="group-open:hidden" />
          <ChevronUp size={14} className="hidden group-open:block" />
          Danger Zone
        </summary>
        <div className="mt-3 bg-red-500/5 border border-red-500/20 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-400">Suspend Clinic</p>
              <p className="text-xs text-white/30 mt-0.5">Disables clinic access for all users</p>
            </div>
            <div className="flex gap-2">
              {practice.subscription !== 'suspended' ? (
                <Button
                  onClick={() => setConfirmDialog('suspend')}
                  className="bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/20 h-8 text-sm"
                >
                  Suspend
                </Button>
              ) : (
                <Button
                  onClick={() => setConfirmDialog('reactivate')}
                  className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/20 h-8 text-sm"
                >
                  Reactivate
                </Button>
              )}
            </div>
          </div>
        </div>
      </details>

      {/* Confirm dialog */}
      <Dialog open={!!confirmDialog} onOpenChange={() => setConfirmDialog(null)}>
        <DialogContent className="bg-[#0f1117] border-white/[0.07] text-white">
          <DialogHeader>
            <DialogTitle>
              {confirmDialog === 'suspend' ? 'Suspend Clinic?' : 'Reactivate Clinic?'}
            </DialogTitle>
            <DialogDescription className="text-white/40">
              {confirmDialog === 'suspend'
                ? `This will suspend ${practice.name} and disable access for all their users.`
                : `This will reactivate ${practice.name} and restore access.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-end mt-4">
            <Button variant="outline" onClick={() => setConfirmDialog(null)} className="border-white/10 text-white/50">
              Cancel
            </Button>
            <Button
              onClick={() => handleStatusChange(confirmDialog === 'suspend' ? 'suspended' : 'active')}
              className={confirmDialog === 'suspend'
                ? 'bg-red-600 hover:bg-red-500 text-white border-0'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-0'}
            >
              {confirmDialog === 'suspend' ? 'Suspend' : 'Reactivate'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={!!editUserTarget} onOpenChange={open => { if (!open) setEditUserTarget(null) }}>
        <DialogContent className="bg-[#0f1117] border-white/[0.07] text-white">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription className="text-white/40">
              {editUserTarget?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-1">
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Full Name</Label>
              <Input
                value={editUserForm.displayName}
                onChange={e => setEditUserForm(f => ({ ...f, displayName: e.target.value }))}
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Email</Label>
              <Input
                type="email"
                value={editUserForm.email}
                onChange={e => setEditUserForm(f => ({ ...f, email: e.target.value }))}
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Role</Label>
              <Select value={editUserForm.role} onValueChange={v => setEditUserForm(f => ({ ...f, role: v }))}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.07] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {['admin', 'doctor', 'dentist', 'staff', 'dental_assistant', 'receptionist'].map(r => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">Phone</Label>
              <Input
                value={editUserForm.phone}
                onChange={e => setEditUserForm(f => ({ ...f, phone: e.target.value }))}
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/60 text-sm">NMC Number</Label>
              <Input
                value={editUserForm.nmcNumber}
                onChange={e => setEditUserForm(f => ({ ...f, nmcNumber: e.target.value }))}
                className="bg-white/[0.04] border-white/[0.07] text-white"
              />
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <Button variant="outline" onClick={() => setEditUserTarget(null)} className="border-white/10 text-white/50">
                Cancel
              </Button>
              <Button
                onClick={handleEditUser}
                disabled={savingUser}
                className="bg-blue-600 hover:bg-blue-500 text-white border-0"
              >
                {savingUser ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetTarget} onOpenChange={closeResetDialog}>
        <DialogContent className="bg-[#0f1117] border-white/[0.07] text-white">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription className="text-white/40">
              {resetTarget?.displayName} · {resetTarget?.email}
            </DialogDescription>
          </DialogHeader>

          {resetPassword ? (
            <div className="space-y-4 mt-1">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                <p className="text-sm font-medium text-emerald-400">Password reset successfully</p>
              </div>
              <div className="space-y-1">
                <Label className="text-white/40 text-xs">New Temporary Password</Label>
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-sm text-white font-mono bg-white/[0.04] rounded-lg px-3 py-2 tracking-wider">{resetPassword}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(resetPassword)
                      setResetCopied(true)
                      setTimeout(() => setResetCopied(false), 2000)
                    }}
                    className="border-white/10 text-white/50 hover:text-white hover:bg-white/5 shrink-0"
                  >
                    {resetCopied ? 'Copied!' : 'Copy'}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-white/30">Share this with the user and ask them to change it after logging in.</p>
              <div className="flex justify-end">
                <Button onClick={closeResetDialog} className="bg-blue-600 hover:bg-blue-500 text-white border-0">
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 mt-1">
              <p className="text-sm text-white/50">
                This will generate a new temporary password for this user. Their current password will stop working immediately.
              </p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={closeResetDialog} className="border-white/10 text-white/50">
                  Cancel
                </Button>
                <Button
                  onClick={handleResetPassword}
                  disabled={resetting}
                  className="bg-amber-600 hover:bg-amber-500 text-white border-0"
                >
                  {resetting ? 'Resetting…' : 'Reset Password'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add User Dialog */}
      <Dialog open={addUserOpen} onOpenChange={closeAddUserDialog}>
        <DialogContent className="bg-[#0f1117] border-white/[0.07] text-white">
          <DialogHeader>
            <DialogTitle>Add User to {practice.name}</DialogTitle>
          </DialogHeader>

          {createdPassword ? (
            <div className="space-y-4 mt-2">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 space-y-1">
                <p className="text-sm font-medium text-emerald-400">User created successfully</p>
                <p className="text-xs text-white/40">Share these credentials with <span className="text-white/60">{addUserForm.displayName}</span></p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-white/40 text-xs">Email</Label>
                  <p className="text-sm text-white/70 font-mono bg-white/[0.04] rounded-lg px-3 py-2">{addUserForm.email}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-white/40 text-xs">Temporary Password</Label>
                  <div className="flex items-center gap-2">
                    <p className="flex-1 text-sm text-white font-mono bg-white/[0.04] rounded-lg px-3 py-2 tracking-wider">{createdPassword}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(createdPassword)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 2000)
                      }}
                      className="border-white/10 text-white/50 hover:text-white hover:bg-white/5 shrink-0"
                    >
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                </div>
              </div>
              <p className="text-xs text-white/30">The user should change this password after their first login.</p>
              <div className="flex justify-end pt-1">
                <Button onClick={closeAddUserDialog} className="bg-blue-600 hover:bg-blue-500 text-white border-0">
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label className="text-white/60 text-sm">Full Name *</Label>
                <Input
                  value={addUserForm.displayName}
                  onChange={e => setAddUserForm(f => ({ ...f, displayName: e.target.value }))}
                  className="bg-white/[0.04] border-white/[0.07] text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-white/60 text-sm">Email *</Label>
                <Input
                  type="email"
                  value={addUserForm.email}
                  onChange={e => setAddUserForm(f => ({ ...f, email: e.target.value }))}
                  className="bg-white/[0.04] border-white/[0.07] text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-white/60 text-sm">Role</Label>
                <Select value={addUserForm.role} onValueChange={v => setAddUserForm(f => ({ ...f, role: v }))}>
                  <SelectTrigger className="bg-white/[0.04] border-white/[0.07] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {['admin', 'doctor', 'dentist', 'staff', 'dental_assistant', 'receptionist'].map(r => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-white/60 text-sm">Phone</Label>
                <Input
                  value={addUserForm.phone}
                  onChange={e => setAddUserForm(f => ({ ...f, phone: e.target.value }))}
                  className="bg-white/[0.04] border-white/[0.07] text-white"
                />
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <Button variant="outline" onClick={closeAddUserDialog} className="border-white/10 text-white/50">
                  Cancel
                </Button>
                <Button
                  onClick={handleAddUser}
                  disabled={addingUser || !addUserForm.email || !addUserForm.displayName}
                  className="bg-blue-600 hover:bg-blue-500 text-white border-0"
                >
                  {addingUser ? 'Creating…' : 'Create User'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

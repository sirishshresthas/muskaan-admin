'use client'

import { useEffect, useState } from 'react'
import { collection, getDocs, orderBy, query } from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { Practice } from '@/src/types'
import Link from 'next/link'
import { Plus, Building2, ArrowUpRight, MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { apiPost } from '@/src/lib/api-client'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type Tab = 'all' | 'trial' | 'active' | 'suspended'

function SubscriptionBadge({ status }: { status: string }) {
  const classes: Record<string, string> = {
    active: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    trial: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    suspended: 'bg-red-500/10 text-red-400 border-red-500/20',
  }
  return (
    <span className={`text-xs border rounded-full px-2 py-0.5 ${classes[status] || 'bg-white/5 text-white/40 border-white/10'}`}>
      {status}
    </span>
  )
}

export default function ClinicsPage() {
  const [practices, setPractices] = useState<Practice[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('all')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  async function load() {
    try {
      const snap = await getDocs(query(collection(db, 'practices'), orderBy('createdAt', 'desc')))
      setPractices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Practice)))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = tab === 'all' ? practices : practices.filter(p => p.subscription === tab)

  async function handleStatus(practiceId: string, status: 'active' | 'suspended') {
    setActionLoading(practiceId)
    try {
      await apiPost('/api/admin/set-practice-status', { practiceId, status })
      toast.success(`Clinic ${status === 'suspended' ? 'suspended' : 'reactivated'}`)
      await load()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setActionLoading(null)
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'trial', label: 'Trial' },
    { key: 'active', label: 'Active' },
    { key: 'suspended', label: 'Suspended' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                tab === t.key
                  ? 'bg-blue-600/15 text-blue-400 font-medium'
                  : 'text-white/40 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Link href="/clinics/new">
          <Button className="bg-blue-600 hover:bg-blue-500 text-white border-0 h-9 text-sm gap-2">
            <Plus size={15} />
            New Clinic
          </Button>
        </Link>
      </div>

      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-12 bg-white/[0.04] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 size={32} className="text-white/20 mx-auto mb-3" />
            <p className="text-white/30 text-sm">No clinics found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.07]">
                  {['Name / Slug', 'Status', 'City', 'Created', ''].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-xs text-white/30 font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-3">
                      <p className="text-white font-medium">{p.name}</p>
                      <p className="text-white/30 text-xs font-mono">{p.id}</p>
                    </td>
                    <td className="px-5 py-3">
                      <SubscriptionBadge status={p.subscription} />
                    </td>
                    <td className="px-5 py-3 text-white/50">{p.city || '—'}</td>
                    <td className="px-5 py-3 text-white/40 text-xs">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/clinics/${p.id}`}
                          className="text-white/30 hover:text-white/70 transition-colors p-1 rounded"
                          title="View clinic"
                        >
                          <ArrowUpRight size={15} />
                        </Link>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="text-white/20 hover:text-white/60 transition-colors p-1 rounded">
                            <MoreHorizontal size={15} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-[#0f1117] border-white/[0.07] text-white min-w-[140px]">
                            {p.subscription !== 'suspended' ? (
                              <DropdownMenuItem
                                onClick={() => handleStatus(p.id, 'suspended')}
                                disabled={actionLoading === p.id}
                                className="text-sm text-red-400 cursor-pointer hover:bg-white/5 focus:bg-white/5"
                              >
                                Suspend
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleStatus(p.id, 'active')}
                                disabled={actionLoading === p.id}
                                className="text-sm text-emerald-400 cursor-pointer hover:bg-white/5 focus:bg-white/5"
                              >
                                Reactivate
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  where,
} from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { Practice, AuditLog, AiUsage } from '@/src/types'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { Building2, Users, UserRound, Brain } from 'lucide-react'
import Link from 'next/link'

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  loading,
}: {
  label: string
  value: string | number
  sub?: string
  icon: any
  loading?: boolean
}) {
  return (
    <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-white/40">{label}</p>
        <div className="text-white/20">
          <Icon size={18} />
        </div>
      </div>
      {loading ? (
        <div className="h-7 w-20 bg-white/[0.06] rounded animate-pulse mb-1" />
      ) : (
        <p className="text-2xl font-semibold text-white">{value}</p>
      )}
      {sub && <p className="text-xs text-white/40 mt-1">{sub}</p>}
    </div>
  )
}

function subBadge(status: string) {
  if (status === 'active') return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
  if (status === 'trial') return 'bg-amber-500/10 text-amber-400 border-amber-500/20'
  return 'bg-red-500/10 text-red-400 border-red-500/20'
}

export default function DashboardPage() {
  const [practices, setPractices] = useState<Practice[]>([])
  const [userCount, setUserCount] = useState(0)
  const [patientCount, setPatientCount] = useState(0)
  const [aiUsage, setAiUsage] = useState<AiUsage[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [practicesSnap, usersSnap, patientsSnap, auditSnap] = await Promise.all([
          getDocs(collection(db, 'practices')),
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'patients')),
          getDocs(query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(10))),
        ])

        const practiceList = practicesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Practice))
        setPractices(practiceList)
        setUserCount(usersSnap.size)
        setPatientCount(patientsSnap.size)
        setAuditLogs(auditSnap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog)))

        // AI usage last 30 days
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
        const aiSnap = await getDocs(
          query(
            collection(db, 'aiUsage'),
            where('createdAt', '>=', thirtyDaysAgo.toISOString()),
            orderBy('createdAt', 'desc')
          )
        )
        setAiUsage(aiSnap.docs.map(d => ({ id: d.id, ...d.data() } as AiUsage)))
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const active = practices.filter(p => p.subscription === 'active').length
  const suspended = practices.filter(p => p.subscription === 'suspended').length
  const totalCost = aiUsage.reduce((s, u) => s + (u.estimatedCostUSD || 0), 0)

  // Build daily chart data for last 30 days
  const days: Record<string, { date: string; text: number; vision: number; audio: number }> = {}
  for (let i = 29; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    days[key] = { date: key.slice(5), text: 0, vision: 0, audio: 0 }
  }
  for (const u of aiUsage) {
    const day = u.createdAt?.slice(0, 10)
    if (day && days[day]) {
      days[day][u.type as 'text' | 'vision' | 'audio'] =
        (days[day][u.type as 'text' | 'vision' | 'audio'] || 0) + 1
    }
  }
  const chartData = Object.values(days)

  // Top clinics by AI calls
  const clinicAiCalls: Record<string, { name: string; subscription: string; calls: number; cost: number }> = {}
  for (const u of aiUsage) {
    if (!clinicAiCalls[u.practiceId]) {
      const practice = practices.find(p => p.id === u.practiceId)
      clinicAiCalls[u.practiceId] = {
        name: practice?.name || u.practiceId,
        subscription: practice?.subscription || 'unknown',
        calls: 0,
        cost: 0,
      }
    }
    clinicAiCalls[u.practiceId].calls++
    clinicAiCalls[u.practiceId].cost += u.estimatedCostUSD || 0
  }
  const topClinics = Object.entries(clinicAiCalls)
    .sort((a, b) => b[1].calls - a[1].calls)
    .slice(0, 10)

  // Cost breakdown
  const costByType = aiUsage.reduce(
    (acc, u) => {
      acc[u.type] = (acc[u.type] || 0) + (u.estimatedCostUSD || 0)
      return acc
    },
    { text: 0, vision: 0, audio: 0 } as Record<string, number>
  )

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Clinics"
          value={loading ? '…' : practices.length}
          sub={loading ? undefined : `${active} active · ${suspended} suspended`}
          icon={Building2}
          loading={loading}
        />
        <StatCard
          label="Total Patients"
          value={loading ? '…' : patientCount.toLocaleString()}
          sub="Active records"
          icon={UserRound}
          loading={loading}
        />
        <StatCard
          label="Total Users"
          value={loading ? '…' : userCount.toLocaleString()}
          sub="Across all clinics"
          icon={Users}
          loading={loading}
        />
        <StatCard
          label="AI Calls This Month"
          value={loading ? '…' : aiUsage.length.toLocaleString()}
          sub={loading ? undefined : `$${totalCost.toFixed(2)} est. cost`}
          icon={Brain}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* AI Usage Chart */}
        <div className="lg:col-span-2 bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
          <h2 className="text-sm font-medium text-white mb-4">AI Calls — Last 30 Days</h2>
          {loading ? (
            <div className="h-48 bg-white/[0.03] rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} barSize={8}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  interval={6}
                />
                <YAxis
                  tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0f1117',
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 8,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="text" stackId="a" fill="#2563EB" radius={[0, 0, 0, 0]} name="Text" />
                <Bar dataKey="vision" stackId="a" fill="#7c3aed" name="Vision" />
                <Bar dataKey="audio" stackId="a" fill="#059669" radius={[2, 2, 0, 0]} name="Audio" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Cost breakdown */}
        <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
          <h2 className="text-sm font-medium text-white mb-4">Cost This Month</h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-8 bg-white/[0.04] rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <p className="text-3xl font-semibold text-white mb-4">${totalCost.toFixed(2)}</p>
              <div className="space-y-3">
                {[
                  { label: 'Text (Claude)', value: costByType.text || 0, color: 'text-blue-400' },
                  { label: 'Vision', value: costByType.vision || 0, color: 'text-purple-400' },
                  { label: 'Audio', value: costByType.audio || 0, color: 'text-emerald-400' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className={`${color}`}>{label}</span>
                    <span className="text-white">${value.toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top clinics */}
        <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
          <h2 className="text-sm font-medium text-white mb-4">Top Clinics by AI Calls</h2>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-9 bg-white/[0.04] rounded animate-pulse" />)}
            </div>
          ) : topClinics.length === 0 ? (
            <p className="text-sm text-white/30">No AI usage data yet</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-white/30 text-xs">
                  <th className="text-left pb-2 font-normal">Clinic</th>
                  <th className="text-right pb-2 font-normal">Calls</th>
                  <th className="text-right pb-2 font-normal">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {topClinics.map(([id, c]) => (
                  <tr key={id} className="hover:bg-white/[0.03]">
                    <td className="py-2">
                      <Link href={`/clinics/${id}`} className="text-white hover:text-blue-400 transition-colors">
                        {c.name}
                      </Link>
                      <span className={`ml-2 text-xs border rounded-full px-2 py-0.5 ${subBadge(c.subscription)}`}>
                        {c.subscription}
                      </span>
                    </td>
                    <td className="py-2 text-right text-white">{c.calls}</td>
                    <td className="py-2 text-right text-white/60">${c.cost.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Recent audit events */}
        <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
          <h2 className="text-sm font-medium text-white mb-4">Recent Audit Events</h2>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-9 bg-white/[0.04] rounded animate-pulse" />)}
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-white/30">No audit events yet</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map(log => (
                <div key={log.id} className="flex items-start gap-3 py-1.5 text-sm border-b border-white/[0.04] last:border-0">
                  <span className="text-white/30 text-xs mt-0.5 flex-shrink-0 tabular-nums">
                    {new Date(log.timestamp).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div className="min-w-0">
                    <span className="text-white/70">{log.actorName}</span>
                    <span className="text-white/30 mx-1">·</span>
                    <span className="text-blue-400 font-mono text-xs">{log.action}</span>
                    {log.resourceLabel && (
                      <span className="text-white/30 text-xs ml-1">({log.resourceLabel})</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

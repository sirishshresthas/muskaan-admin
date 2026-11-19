'use client'

import { useEffect, useState } from 'react'
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
} from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { AiUsage, Practice } from '@/src/types'
import Link from 'next/link'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { Brain, DollarSign, Building2, Zap } from 'lucide-react'

const RANGE_DAYS: Record<string, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
}

const COLORS = {
  text: '#2563EB',
  vision: '#7c3aed',
  audio: '#059669',
}

const FEATURE_COLORS: Record<string, string> = {
  chart_note: '#2563EB',
  xray_analysis: '#7c3aed',
  transcription: '#059669',
  treatment_plan: '#d97706',
  ai_chat: '#dc2626',
}

function StatCard({ label, value, sub, icon: Icon }: { label: string; value: string; sub?: string; icon: any }) {
  return (
    <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-white/40">{label}</p>
        <div className="text-white/20"><Icon size={18} /></div>
      </div>
      <p className="text-2xl font-semibold text-white">{value}</p>
      {sub && <p className="text-xs text-white/40 mt-1">{sub}</p>}
    </div>
  )
}

export default function UsagePage() {
  const [range, setRange] = useState('30d')
  const [aiUsage, setAiUsage] = useState<AiUsage[]>([])
  const [practices, setPractices] = useState<Practice[]>([])
  const [loading, setLoading] = useState(true)
  const [sortKey, setSortKey] = useState<'cost' | 'calls'>('cost')

  useEffect(() => {
    load()
  }, [range])

  async function load() {
    setLoading(true)
    try {
      const days = RANGE_DAYS[range] || 30
      const from = new Date()
      from.setDate(from.getDate() - days)

      const [practicesSnap, aiSnap] = await Promise.all([
        getDocs(collection(db, 'practices')),
        getDocs(
          query(
            collection(db, 'aiUsage'),
            where('createdAt', '>=', from.toISOString()),
            orderBy('createdAt', 'desc')
          )
        ),
      ])

      setPractices(practicesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Practice)))
      setAiUsage(aiSnap.docs.map(d => ({ id: d.id, ...d.data() } as AiUsage)))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const totalCost = aiUsage.reduce((s, u) => s + (u.estimatedCostUSD || 0), 0)
  const activePractices = practices.filter(p => p.subscription === 'active').length
  const avgCostPerClinic = activePractices > 0 ? totalCost / activePractices : 0

  // Feature counts for "most active feature"
  const featureCounts: Record<string, number> = {}
  for (const u of aiUsage) {
    featureCounts[u.feature] = (featureCounts[u.feature] || 0) + 1
  }
  const topFeature = Object.entries(featureCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'

  // Daily cost line chart
  const dailyCostMap: Record<string, number> = {}
  for (const u of aiUsage) {
    const day = u.createdAt?.slice(0, 10)
    if (day) dailyCostMap[day] = (dailyCostMap[day] || 0) + (u.estimatedCostUSD || 0)
  }
  const dailyCost = Object.entries(dailyCostMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, cost]) => ({ date: date.slice(5), cost: +cost.toFixed(4) }))

  // Donut: type breakdown
  const typeCost = { text: 0, vision: 0, audio: 0 }
  for (const u of aiUsage) {
    typeCost[u.type as keyof typeof typeCost] =
      (typeCost[u.type as keyof typeof typeCost] || 0) + (u.estimatedCostUSD || 0)
  }
  const donutData = [
    { name: 'Text', value: typeCost.text, color: COLORS.text },
    { name: 'Vision', value: typeCost.vision, color: COLORS.vision },
    { name: 'Audio', value: typeCost.audio, color: COLORS.audio },
  ].filter(d => d.value > 0)

  // Per-clinic stats
  const clinicStats: Record<string, {
    name: string; text: number; vision: number; audio: number;
    tokens: number; audioMin: number; cost: number
  }> = {}
  for (const u of aiUsage) {
    if (!clinicStats[u.practiceId]) {
      const p = practices.find(p => p.id === u.practiceId)
      clinicStats[u.practiceId] = {
        name: p?.name || u.practiceId,
        text: 0, vision: 0, audio: 0, tokens: 0, audioMin: 0, cost: 0
      }
    }
    const s = clinicStats[u.practiceId]
    s[u.type as 'text' | 'vision' | 'audio']++
    s.tokens += (u.inputTokens || 0) + (u.outputTokens || 0)
    s.audioMin += (u.audioDurationSeconds || 0) / 60
    s.cost += u.estimatedCostUSD || 0
  }
  const clinicRows = Object.entries(clinicStats)
    .sort((a, b) => sortKey === 'cost' ? b[1].cost - a[1].cost : (b[1].text + b[1].vision + b[1].audio) - (a[1].text + a[1].vision + a[1].audio))
    .slice(0, 20)

  // Top 10 clinics bar chart
  const topClinicChart = clinicRows.slice(0, 10).map(([id, s]) => ({
    name: s.name.length > 12 ? s.name.slice(0, 12) + '…' : s.name,
    cost: +s.cost.toFixed(4),
  }))

  // Feature bar chart
  const featureChart = Object.entries(featureCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([feature, count]) => ({ feature: feature.replace('_', ' '), count }))

  return (
    <div className="space-y-6">
      {/* Range filter */}
      <div className="flex gap-1">
        {['7d', '30d', '90d'].map(r => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${range === r ? 'bg-blue-600/15 text-blue-400 font-medium' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
          >
            Last {r}
          </button>
        ))}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total AI Calls" value={loading ? '…' : aiUsage.length.toLocaleString()} icon={Brain} />
        <StatCard label="Total Cost" value={loading ? '…' : `$${totalCost.toFixed(2)}`} icon={DollarSign} />
        <StatCard label="Avg Cost / Clinic" value={loading ? '…' : `$${avgCostPerClinic.toFixed(2)}`} sub={`${activePractices} active clinics`} icon={Building2} />
        <StatCard label="Top Feature" value={loading ? '…' : topFeature.replace('_', ' ')} sub={topFeature !== '—' ? `${featureCounts[topFeature]} calls` : undefined} icon={Zap} />
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <div key={i} className="h-48 bg-white/[0.04] rounded-2xl animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Line chart — daily cost */}
            <div className="lg:col-span-2 bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-4">Daily Total Cost</h3>
              {dailyCost.length === 0 ? (
                <p className="text-sm text-white/30 py-8 text-center">No data</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={dailyCost}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} interval={Math.floor(dailyCost.length / 6)} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#0f1117', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, color: '#fff', fontSize: 12 }} formatter={(v: any) => `$${v}`} />
                    <Line type="monotone" dataKey="cost" stroke="#2563EB" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Donut — type breakdown */}
            <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-4">Cost by Type</h3>
              {donutData.length === 0 ? (
                <p className="text-sm text-white/30 py-8 text-center">No data</p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={140}>
                    <PieChart>
                      <Pie data={donutData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} dataKey="value">
                        {donutData.map((d, i) => (
                          <Cell key={i} fill={d.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#0f1117', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, color: '#fff', fontSize: 12 }} formatter={(v: any) => `$${Number(v).toFixed(4)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1.5 mt-2">
                    {donutData.map(d => (
                      <div key={d.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                          <span className="text-white/60">{d.name}</span>
                        </div>
                        <span className="text-white">${d.value.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top clinics bar */}
            <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-4">Top 10 Clinics by Cost</h3>
              {topClinicChart.length === 0 ? (
                <p className="text-sm text-white/30 py-8 text-center">No data</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={topClinicChart} layout="vertical" barSize={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} tickLine={false} axisLine={false} width={80} />
                    <Tooltip contentStyle={{ background: '#0f1117', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, color: '#fff', fontSize: 12 }} formatter={(v: any) => `$${v}`} />
                    <Bar dataKey="cost" fill="#2563EB" radius={[0, 2, 2, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Feature bar */}
            <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-white mb-4">Usage by Feature</h3>
              {featureChart.length === 0 ? (
                <p className="text-sm text-white/30 py-8 text-center">No data</p>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={featureChart} layout="vertical" barSize={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="feature" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} tickLine={false} axisLine={false} width={80} />
                    <Tooltip contentStyle={{ background: '#0f1117', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 8, color: '#fff', fontSize: 12 }} />
                    <Bar dataKey="count" fill="#7c3aed" radius={[0, 2, 2, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Per-clinic table */}
          <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Per-Clinic Usage</h3>
              <div className="flex gap-1">
                {(['cost', 'calls'] as const).map(k => (
                  <button
                    key={k}
                    onClick={() => setSortKey(k)}
                    className={`px-2.5 py-1 rounded text-xs transition-colors ${sortKey === k ? 'bg-blue-600/15 text-blue-400' : 'text-white/30 hover:text-white'}`}
                  >
                    Sort by {k}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {['Clinic', 'Text', 'Vision', 'Audio', 'Total Tokens', 'Audio (min)', 'Cost'].map(h => (
                      <th key={h} className="text-left px-5 py-3 text-xs text-white/30 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {clinicRows.length === 0 ? (
                    <tr><td colSpan={7} className="px-5 py-8 text-center text-white/30 text-sm">No usage data</td></tr>
                  ) : clinicRows.map(([id, s]) => (
                    <tr key={id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-3">
                        <Link href={`/clinics/${id}?tab=usage`} className="text-white hover:text-blue-400 transition-colors">
                          {s.name}
                        </Link>
                      </td>
                      <td className="px-5 py-3 text-white/60">{s.text}</td>
                      <td className="px-5 py-3 text-white/60">{s.vision}</td>
                      <td className="px-5 py-3 text-white/60">{s.audio}</td>
                      <td className="px-5 py-3 text-white/60">{s.tokens.toLocaleString()}</td>
                      <td className="px-5 py-3 text-white/60">{s.audioMin.toFixed(1)}</td>
                      <td className="px-5 py-3 text-white font-medium">${s.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cost reference box */}
          <div className="bg-white/[0.015] border border-white/[0.05] rounded-xl p-4">
            <p className="text-xs text-white/30 font-medium mb-2">Cost Reference</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {[
                { model: 'Claude Opus 4.6', rate: '$15 / M input tokens · $75 / M output tokens' },
                { model: 'gpt-4o-transcribe', rate: '$0.006 / minute of audio' },
                { model: 'gpt-4o (vision)', rate: '$5 / M input tokens' },
              ].map(({ model, rate }) => (
                <div key={model} className="flex flex-col gap-0.5">
                  <span className="text-white/50 font-mono">{model}</span>
                  <span className="text-white/30">{rate}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

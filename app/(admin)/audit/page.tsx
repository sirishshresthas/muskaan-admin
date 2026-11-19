'use client'

import { Fragment, useEffect, useState } from 'react'
import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  startAfter,
  where,
} from 'firebase/firestore'
import { db } from '@/src/lib/firebase'
import { AuditLog, Practice } from '@/src/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Download, ChevronDown, ChevronUp } from 'lucide-react'

function Badge({ role }: { role: string }) {
  const c: Record<string, string> = {
    super_admin: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    admin: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    doctor: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    dentist: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  }
  return (
    <span className={`text-xs border rounded-full px-2 py-0.5 ${c[role] || 'bg-white/5 text-white/40 border-white/10'}`}>
      {role}
    </span>
  )
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [practices, setPractices] = useState<Practice[]>([])
  const [loading, setLoading] = useState(true)
  const [lastDoc, setLastDoc] = useState<any>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [expandedRow, setExpandedRow] = useState<string | null>(null)

  // Filters
  const [filterPractice, setFilterPractice] = useState('all')
  const [filterAction, setFilterAction] = useState('')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')

  useEffect(() => {
    getDocs(collection(db, 'practices')).then(snap => {
      setPractices(snap.docs.map(d => ({ id: d.id, ...d.data() } as Practice)))
    })
    load()
  }, [])

  async function load(append = false) {
    if (!append) setLoading(true)
    else setLoadingMore(true)
    try {
      let q = query(
        collection(db, 'auditLogs'),
        orderBy('timestamp', 'desc'),
        limit(100)
      )
      if (filterPractice !== 'all') {
        q = query(
          collection(db, 'auditLogs'),
          where('practiceId', '==', filterPractice),
          orderBy('timestamp', 'desc'),
          limit(100)
        )
      }
      if (append && lastDoc) {
        q = query(
          collection(db, 'auditLogs'),
          ...(filterPractice !== 'all' ? [where('practiceId', '==', filterPractice)] : []),
          orderBy('timestamp', 'desc'),
          startAfter(lastDoc),
          limit(100)
        )
      }
      const snap = await getDocs(q)
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog))
      setLogs(prev => append ? [...prev, ...items] : items)
      setLastDoc(snap.docs[snap.docs.length - 1] || null)
      setHasMore(snap.docs.length === 100)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  function applyFilters() {
    setLastDoc(null)
    load()
  }

  const filtered = logs.filter(log => {
    if (filterAction && !log.action.toLowerCase().includes(filterAction.toLowerCase())) return false
    if (filterFrom && log.timestamp < filterFrom) return false
    if (filterTo && log.timestamp > filterTo + 'T23:59:59') return false
    return true
  })

  function exportCSV() {
    const headers = ['Timestamp', 'Practice', 'Actor', 'Role', 'Action', 'Resource Type', 'Resource Label', 'Metadata']
    const rows = filtered.map(log => [
      log.timestamp,
      log.practiceId,
      log.actorName,
      log.actorRole,
      log.action,
      log.resourceType,
      log.resourceLabel || '',
      log.metadata ? JSON.stringify(log.metadata) : '',
    ])
    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function getPracticeName(id: string) {
    return practices.find(p => p.id === id)?.name || id
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Select value={filterPractice} onValueChange={setFilterPractice}>
            <SelectTrigger className="bg-white/[0.04] border-white/[0.07] text-white text-sm h-9">
              <SelectValue placeholder="All practices" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Practices</SelectItem>
              {practices.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Filter by action…"
            value={filterAction}
            onChange={e => setFilterAction(e.target.value)}
            className="bg-white/[0.04] border-white/[0.07] text-white placeholder:text-white/20 h-9 text-sm"
          />
          <Input
            type="date"
            value={filterFrom}
            onChange={e => setFilterFrom(e.target.value)}
            className="bg-white/[0.04] border-white/[0.07] text-white h-9 text-sm"
          />
          <Input
            type="date"
            value={filterTo}
            onChange={e => setFilterTo(e.target.value)}
            className="bg-white/[0.04] border-white/[0.07] text-white h-9 text-sm"
          />
          <div className="flex gap-2">
            <Button
              onClick={applyFilters}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white border-0 h-9 text-sm"
            >
              Apply
            </Button>
            <Button
              onClick={exportCSV}
              variant="outline"
              className="border-white/10 text-white/50 hover:text-white hover:bg-white/5 h-9 px-3"
              title="Export CSV"
            >
              <Download size={15} />
            </Button>
          </div>
        </div>
      </div>

      <div className="bg-white/[0.025] border border-white/[0.07] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-10 bg-white/[0.04] rounded-lg animate-pulse" />)}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.07]">
                    {['Timestamp', 'Practice', 'Actor', 'Role', 'Action', 'Resource', 'Label', ''].map((h, i) => (
                      <th key={i} className="text-left px-4 py-3 text-xs text-white/30 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-white/30 text-sm">
                        No audit events found
                      </td>
                    </tr>
                  ) : (
                    filtered.map(log => (
                      <Fragment key={log.id}>
                        <tr className="hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 text-white/30 text-xs tabular-nums">
                            {new Date(log.timestamp).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="px-4 py-2.5 text-white/50 text-xs">{getPracticeName(log.practiceId)}</td>
                          <td className="px-4 py-2.5 text-white/70">{log.actorName}</td>
                          <td className="px-4 py-2.5"><Badge role={log.actorRole} /></td>
                          <td className="px-4 py-2.5 text-blue-400 font-mono text-xs">{log.action}</td>
                          <td className="px-4 py-2.5 text-white/40 text-xs">{log.resourceType}</td>
                          <td className="px-4 py-2.5 text-white/50 text-xs">{log.resourceLabel || '—'}</td>
                          <td className="px-4 py-2.5">
                            {log.metadata && Object.keys(log.metadata).length > 0 && (
                              <button
                                onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}
                                className="text-white/20 hover:text-white/50 transition-colors"
                              >
                                {expandedRow === log.id ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                            )}
                          </td>
                        </tr>
                        {expandedRow === log.id && log.metadata && (
                          <tr className="bg-white/[0.02]">
                            <td colSpan={8} className="px-4 py-3">
                              <pre className="text-xs text-white/40 font-mono overflow-x-auto">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {hasMore && (
              <div className="px-5 py-3 border-t border-white/[0.07]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => load(true)}
                  disabled={loadingMore}
                  className="border-white/10 text-white/50 hover:text-white hover:bg-white/5"
                >
                  {loadingMore ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

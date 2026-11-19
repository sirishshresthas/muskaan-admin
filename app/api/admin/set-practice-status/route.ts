import { NextRequest } from 'next/server'
import { getAdminDb } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()

    const body = await request.json()
    const { practiceId, status } = body

    if (!practiceId || !status) {
      return errorResponse('practiceId and status are required')
    }
    if (!['active', 'suspended', 'trial'].includes(status)) {
      return errorResponse('status must be active, suspended, or trial')
    }

    const now = new Date().toISOString()
    await db.doc(`practices/${practiceId}`).update({ subscription: status, updatedAt: now })

    const action = status === 'suspended' ? 'practice.suspend' : 'practice.reactivate'
    await db.collection('auditLogs').add({
      practiceId,
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action,
      resourceType: 'practice',
      resourceId: practiceId,
      metadata: { status },
      timestamp: now,
    })

    return Response.json({ success: true })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('set-practice-status error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

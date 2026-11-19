import { NextRequest } from 'next/server'
import { getAdminDb } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()

    const body = await request.json()
    const { uid, status } = body

    if (!uid || !status) {
      return errorResponse('uid and status are required')
    }
    if (!['active', 'deactivated'].includes(status)) {
      return errorResponse('status must be active or deactivated')
    }

    const now = new Date().toISOString()
    const snap = await db.doc(`users/${uid}`).get()
    const userData = snap.data()

    await db.doc(`users/${uid}`).update({ status, updatedAt: now })

    const action = status === 'deactivated' ? 'user.deactivate' : 'user.activate'
    await db.collection('auditLogs').add({
      practiceId: userData?.practiceId || 'unknown',
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action,
      resourceType: 'user',
      resourceId: uid,
      resourceLabel: userData?.displayName || uid,
      metadata: { status },
      timestamp: now,
    })

    return Response.json({ success: true })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('set-user-status error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

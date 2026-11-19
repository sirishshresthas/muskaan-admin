import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()
    const auth = getAdminAuth()

    const { uid } = await request.json()
    if (!uid) return errorResponse('uid is required')

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
    const tempPassword = 'Mk-' + Array.from({ length: 9 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')

    await auth.updateUser(uid, { password: tempPassword })

    const userSnap = await db.doc(`users/${uid}`).get()
    const userData = userSnap.data() || {}

    await db.collection('auditLogs').add({
      practiceId: userData.practiceId || '',
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'user.password_reset',
      resourceType: 'user',
      resourceId: uid,
      resourceLabel: userData.displayName || uid,
      timestamp: new Date().toISOString(),
    })

    return Response.json({ tempPassword })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('reset-user-password error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

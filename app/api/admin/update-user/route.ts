import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()
    const auth = getAdminAuth()

    const { uid, displayName, email, role, phone, nmcNumber } = await request.json()
    if (!uid) return errorResponse('uid is required')

    const now = new Date().toISOString()

    const authUpdate: Record<string, any> = {}
    if (displayName) authUpdate.displayName = displayName
    if (email) authUpdate.email = email
    if (Object.keys(authUpdate).length) await auth.updateUser(uid, authUpdate)

    const dbUpdate: Record<string, any> = { updatedAt: now }
    if (displayName) dbUpdate.displayName = displayName
    if (email) dbUpdate.email = email
    if (role) dbUpdate.role = role
    if (phone !== undefined) dbUpdate.phone = phone || null
    if (nmcNumber !== undefined) dbUpdate.nmcNumber = nmcNumber || null

    await db.doc(`users/${uid}`).update(dbUpdate)

    if (role) {
      const userSnap = await db.doc(`users/${uid}`).get()
      const practiceId = userSnap.data()?.practiceId
      if (practiceId) {
        await db.doc(`userRoles/role_${uid}`).update({ role, updatedAt: now })
      }
    }

    await db.collection('auditLogs').add({
      practiceId: (await db.doc(`users/${uid}`).get()).data()?.practiceId || '',
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'user.update',
      resourceType: 'user',
      resourceId: uid,
      resourceLabel: displayName || uid,
      metadata: dbUpdate,
      timestamp: now,
    })

    return Response.json({ success: true })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('update-user error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

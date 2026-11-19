import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()
    const auth = getAdminAuth()

    const body = await request.json()
    const { email, displayName } = body

    if (!email || !displayName) {
      return errorResponse('email and displayName are required')
    }

    const now = new Date().toISOString()

    const newUser = await auth.createUser({ email, displayName, emailVerified: false })
    const uid = newUser.uid

    await db.doc(`users/${uid}`).set({
      uid,
      email,
      displayName,
      role: 'super_admin',
      status: 'active',
      practiceId: 'default',
      createdAt: now,
      updatedAt: now,
    })

    await db.doc(`userRoles/role_${uid}`).set({
      uid,
      role: 'super_admin',
      practiceId: 'default',
      createdAt: now,
    })

    await auth.generatePasswordResetLink(email)

    await db.collection('auditLogs').add({
      practiceId: 'default',
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'user.create',
      resourceType: 'user',
      resourceId: uid,
      resourceLabel: displayName,
      timestamp: now,
    })

    return Response.json({ uid })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('create-superadmin error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

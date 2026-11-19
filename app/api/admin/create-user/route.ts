import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()
    const auth = getAdminAuth()

    const body = await request.json()
    const { practiceId, email, displayName, role, phone, nmcNumber } = body

    if (!practiceId || !email || !displayName || !role) {
      return errorResponse('practiceId, email, displayName, and role are required')
    }

    const now = new Date().toISOString()

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
    const tempPassword = 'Mk-' + Array.from({ length: 9 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')

    const newUser = await auth.createUser({
      email,
      displayName,
      password: tempPassword,
      emailVerified: false,
    })

    const uid = newUser.uid

    const userData: Record<string, any> = {
      uid,
      email,
      displayName,
      role,
      status: 'active',
      practiceId,
      createdAt: now,
      updatedAt: now,
    }
    if (phone) userData.phone = phone
    if (nmcNumber) userData.nmcNumber = nmcNumber

    await db.doc(`users/${uid}`).set(userData)
    await db.doc(`userRoles/role_${uid}`).set({ uid, role, practiceId, createdAt: now })

    await db.collection('auditLogs').add({
      practiceId,
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'user.create',
      resourceType: 'user',
      resourceId: uid,
      resourceLabel: displayName,
      timestamp: now,
    })

    return Response.json({ uid, tempPassword })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('create-user error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

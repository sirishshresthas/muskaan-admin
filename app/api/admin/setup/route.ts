import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { setupSecret, superAdminEmail } = body

    const expectedSecret = process.env.SETUP_SECRET
    if (!expectedSecret) {
      return errorResponse('SETUP_SECRET is not configured — remove it after first use', 403)
    }
    if (setupSecret !== expectedSecret) {
      return errorResponse('Invalid setup secret', 403)
    }
    if (!superAdminEmail) {
      return errorResponse('superAdminEmail is required')
    }

    const db = getAdminDb()
    const auth = getAdminAuth()
    const now = new Date().toISOString()

    const practiceRef = db.doc('practices/default')
    const existingPractice = await practiceRef.get()
    if (!existingPractice.exists) {
      await practiceRef.set({
        id: 'default',
        name: 'Muskaan Platform',
        subscription: 'active',
        createdBy: 'system',
        createdAt: now,
        updatedAt: now,
      })
    }

    let uid: string
    try {
      const existingUser = await auth.getUserByEmail(superAdminEmail)
      uid = existingUser.uid
    } catch {
      const newUser = await auth.createUser({ email: superAdminEmail, emailVerified: false })
      uid = newUser.uid
    }

    await db.doc(`users/${uid}`).set({
      uid,
      email: superAdminEmail,
      displayName: superAdminEmail.split('@')[0],
      role: 'super_admin',
      status: 'active',
      practiceId: 'default',
      createdAt: now,
      updatedAt: now,
    }, { merge: true })

    await db.doc(`userRoles/role_${uid}`).set({
      uid,
      role: 'super_admin',
      practiceId: 'default',
      createdAt: now,
    }, { merge: true })

    const resetLink = await auth.generatePasswordResetLink(superAdminEmail)

    return Response.json({
      success: true,
      uid,
      message: `Super admin created. Password reset link sent to ${superAdminEmail}. Remove SETUP_SECRET from env after this call.`,
      resetLink,
    })
  } catch (err: any) {
    console.error('setup error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

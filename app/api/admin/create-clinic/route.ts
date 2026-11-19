import { NextRequest } from 'next/server'
import { getAdminDb, getAdminAuth } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()
    const auth = getAdminAuth()

    const body = await request.json()
    const { name, slug, city, country, subscription, trialEndsAt, adminEmail, adminDisplayName } = body

    if (!name || !slug || !adminEmail) {
      return errorResponse('name, slug, and adminEmail are required')
    }
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return errorResponse('Slug must be lowercase letters, numbers, and hyphens only')
    }

    const existing = await db.doc(`practices/${slug}`).get()
    if (existing.exists) {
      return errorResponse('A clinic with this slug already exists', 409)
    }

    const now = new Date().toISOString()

    await db.doc(`practices/${slug}`).set({
      id: slug,
      name,
      slug,
      city: city || null,
      country: country || null,
      subscription: subscription || 'trial',
      trialEndsAt: trialEndsAt || null,
      // branding — read by clinic app at login time
      logoUrl: null,
      brandColor: null,
      welcomeMessage: null,
      createdBy: actorUid,
      createdAt: now,
      updatedAt: now,
    })

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
    const tempPassword = 'Mk-' + Array.from({ length: 9 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')

    const adminUser = await auth.createUser({
      email: adminEmail,
      displayName: adminDisplayName || adminEmail.split('@')[0],
      password: tempPassword,
      emailVerified: false,
    })

    const adminUid = adminUser.uid

    await db.doc(`users/${adminUid}`).set({
      uid: adminUid,
      email: adminEmail,
      displayName: adminDisplayName || adminEmail.split('@')[0],
      role: 'admin',
      status: 'active',
      practiceId: slug,
      createdAt: now,
      updatedAt: now,
    })

    await db.doc(`userRoles/role_${adminUid}`).set({
      uid: adminUid,
      role: 'admin',
      practiceId: slug,
      createdAt: now,
    })

    await db.collection('auditLogs').add({
      practiceId: slug,
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'practice.create',
      resourceType: 'practice',
      resourceId: slug,
      resourceLabel: name,
      timestamp: now,
    })

    return Response.json({ practiceId: slug, adminUid, tempPassword })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('create-clinic error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

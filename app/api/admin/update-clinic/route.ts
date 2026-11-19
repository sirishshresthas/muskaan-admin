import { NextRequest } from 'next/server'
import { getAdminDb } from '@/src/lib/firebase-admin'
import { verifySuperAdmin, errorResponse } from '@/src/lib/api-auth'

export async function POST(request: NextRequest) {
  try {
    const actorUid = await verifySuperAdmin(request)
    const db = getAdminDb()

    const body = await request.json()
    const { practiceId, ...fields } = body

    if (!practiceId) {
      return errorResponse('practiceId is required')
    }

    const now = new Date().toISOString()
    const allowed = ['name', 'city', 'country', 'phone', 'email', 'subscription', 'trialEndsAt']
    const updateData: Record<string, any> = { updatedAt: now }

    for (const key of allowed) {
      if (fields[key] !== undefined) updateData[key] = fields[key]
    }

    await db.doc(`practices/${practiceId}`).update(updateData)

    await db.collection('auditLogs').add({
      practiceId,
      actorUid,
      actorName: 'Super Admin',
      actorRole: 'super_admin',
      action: 'practice.update',
      resourceType: 'practice',
      resourceId: practiceId,
      metadata: updateData,
      timestamp: now,
    })

    return Response.json({ success: true })
  } catch (err: any) {
    if (err.message === 'Missing authorization token' || err.message === 'Access denied') {
      return errorResponse(err.message, 401)
    }
    console.error('update-clinic error:', err)
    return errorResponse(err.message || 'Internal server error', 500)
  }
}

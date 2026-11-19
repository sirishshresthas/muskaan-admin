import { NextRequest } from 'next/server'
import { getAdminAuth, getAdminDb } from './firebase-admin'

export async function verifySuperAdmin(request: NextRequest): Promise<string> {
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) {
    throw new Error('Missing authorization token')
  }
  const token = authorization.slice(7)
  const decoded = await getAdminAuth().verifyIdToken(token)
  const snap = await getAdminDb().doc(`users/${decoded.uid}`).get()
  const data = snap.data()
  if (!data || data.role !== 'super_admin') {
    throw new Error('Access denied')
  }
  return decoded.uid
}

export function errorResponse(message: string, status = 400) {
  return Response.json({ error: message }, { status })
}

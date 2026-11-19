import { NextRequest, NextResponse } from 'next/server'

// Auth guard is handled client-side in the admin layout.
// This proxy just passes requests through.
export function proxy(_request: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}

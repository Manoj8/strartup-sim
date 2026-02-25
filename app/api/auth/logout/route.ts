import { NextResponse } from 'next/server'

// Logout is handled client-side via supabase.auth.signOut()
// This route exists for API surface completeness
export async function POST() {
  return NextResponse.json({ message: 'Logout handled client-side' })
}

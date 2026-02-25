import { NextResponse } from 'next/server'

// Login is handled client-side via supabase.auth.signInWithPassword()
// This route exists for API surface completeness
export async function POST() {
  return NextResponse.json(
    { error: 'Login is handled client-side via Supabase Auth SDK' },
    { status: 400 }
  )
}

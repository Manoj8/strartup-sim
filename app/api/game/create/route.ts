import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(request: Request) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 })
    }

    // Check if user already has a game
    const { data: existingGame } = await supabaseAdmin
      .from('games')
      .select('*')
      .eq('user_id', userId)
      .single()

    if (existingGame) {
      return NextResponse.json({ game: existingGame })
    }

    // Create new game with initial state
    const { data, error } = await supabaseAdmin
      .from('games')
      .insert({
        user_id: userId,
        cash: 1000000,
        engineers: 4,
        sales_staff: 2,
        product_quality: 50,
        year: 1,
        quarter: 1,
        history: [],
        status: 'playing',
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ game: data })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

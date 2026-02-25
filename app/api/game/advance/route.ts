import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Simulation constants (from spec)
const INDUSTRY_AVG_SALARY = 30000
const NEW_HIRE_COST = 5000

interface HistoryItem {
  quarter: number
  year: number
  cash: number
  revenue: number
  netIncome: number
}

export async function POST(request: Request) {
  try {
    const { userId, decisions } = await request.json()

    if (!userId || !decisions) {
      return NextResponse.json({ error: 'userId and decisions are required' }, { status: 400 })
    }

    const { price, newEngineers, newSales, salaryPct } = decisions

    // Validate decisions
    if (price < 100 || price > 2000) {
      return NextResponse.json({ error: 'Price must be between 100 and 2000' }, { status: 400 })
    }
    if (newEngineers < 0 || newEngineers > 5) {
      return NextResponse.json({ error: 'New engineers must be between 0 and 5' }, { status: 400 })
    }
    if (newSales < 0 || newSales > 5) {
      return NextResponse.json({ error: 'New sales must be between 0 and 5' }, { status: 400 })
    }
    if (salaryPct < 50 || salaryPct > 150) {
      return NextResponse.json({ error: 'Salary percentage must be between 50 and 150' }, { status: 400 })
    }

    // Load current game state from database
    const { data: game, error: loadError } = await supabaseAdmin
      .from('games')
      .select('*')
      .eq('user_id', userId)
      .single()

    if (loadError || !game) {
      return NextResponse.json({ error: 'Game not found' }, { status: 404 })
    }

    // Don't allow advancing a finished game
    if (game.status !== 'playing') {
      return NextResponse.json({ error: 'Game is already over' }, { status: 400 })
    }

    // ===== RUN SIMULATION SERVER-SIDE =====
    const { engineers, sales_staff, product_quality, cash } = game

    // 1. Apply new hires (one-time cost)
    const hiringCost = (newEngineers + newSales) * NEW_HIRE_COST
    const updatedEngineers = engineers + newEngineers
    const updatedSalesStaff = sales_staff + newSales

    // 2. Calculate salary cost per person per quarter
    const salaryCost = (salaryPct / 100) * INDUSTRY_AVG_SALARY

    // 3. Update product quality: quality += engineers * 0.5 (cap: 100)
    const newQuality = Math.min(100, product_quality + engineers * 0.5)

    // 4. Calculate market demand: quality * 10 - price * 0.0001 (floor: 0)
    const demand = Math.max(0, newQuality * 10 - price * 0.0001)

    // 5. Calculate units sold: demand * sales_staff * 0.5 (integer)
    const units = Math.floor(demand * updatedSalesStaff * 0.5)

    // 6. Calculate revenue: price * units
    const revenue = price * units

    // 7. Calculate total payroll: salary_cost * (engineers + sales_staff)
    const totalPayroll = salaryCost * (updatedEngineers + updatedSalesStaff)

    // 8. Calculate net income: revenue - total_payroll
    const netIncome = revenue - totalPayroll

    // 9. Calculate end-of-quarter cash: cash + net_income - hiring_cost
    const newCash = cash + netIncome - hiringCost
    // ===== END SIMULATION =====

    // Build history entry
    const newHistoryItem: HistoryItem = {
      quarter: game.quarter,
      year: game.year,
      cash: newCash,
      revenue,
      netIncome,
    }
    const currentHistory: HistoryItem[] = game.history || []
    const newHistory = [...currentHistory, newHistoryItem].slice(-4) // Keep last 4 quarters

    // Calculate next quarter/year
    let newQuarter = game.quarter + 1
    let newYear = game.year
    if (newQuarter > 4) {
      newQuarter = 1
      newYear += 1
    }

    // Determine game status
    let status = 'playing'
    if (newCash <= 0) {
      status = 'lost'
    } else if (newYear > 10) {
      status = 'won'
    }

    // Calculate cumulative profit from all history
    const allHistory = [...currentHistory, newHistoryItem]
    const totalProfit = allHistory.reduce(
      (sum: number, h: HistoryItem) => sum + (h.netIncome || 0),
      0
    )

    // Persist updated state to database
    const { data: updatedGame, error: updateError } = await supabaseAdmin
      .from('games')
      .update({
        cash: newCash,
        engineers: updatedEngineers,
        sales_staff: updatedSalesStaff,
        product_quality: newQuality,
        quarter: newQuarter,
        year: newYear,
        history: newHistory,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single()

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 })
    }

    // Return updated game state + simulation results
    return NextResponse.json({
      game: updatedGame,
      results: {
        revenue,
        netIncome,
        units,
        totalPayroll,
        hiringCost,
        totalProfit,
      },
    })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

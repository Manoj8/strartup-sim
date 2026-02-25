'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import styles from './game.module.css'

type HistoryItem = {
  quarter: number
  year: number
  cash: number
  revenue: number
  netIncome: number
}

type GameState = {
  cash: number
  engineers: number
  salesStaff: number
  productQuality: number
  year: number
  quarter: number
  history: HistoryItem[]
  status: string
}

type Decisions = {
  price: number
  newEngineers: number
  newSales: number
  salaryPct: number
}

type TurnResults = {
  revenue: number
  netIncome: number
  units: number
  totalPayroll: number
  hiringCost: number
} | null

const INDUSTRY_AVG_SALARY = 30000

export default function GamePage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [decisions, setDecisions] = useState<Decisions>({
    price: 500,
    newEngineers: 0,
    newSales: 0,
    salaryPct: 100,
  })
  const [isProcessing, setIsProcessing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [lastResults, setLastResults] = useState<TurnResults>(null)

  const loadGame = useCallback(async (uid: string) => {
    try {
      const res = await fetch('/api/game/load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid }),
      })

      if (!res.ok) {
        const createRes = await fetch('/api/game/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: uid }),
        })
        const createData = await createRes.json()
        if (createData.game) {
          setGameState({
            cash: createData.game.cash,
            engineers: createData.game.engineers,
            salesStaff: createData.game.sales_staff,
            productQuality: createData.game.product_quality,
            year: createData.game.year,
            quarter: createData.game.quarter,
            history: createData.game.history || [],
            status: createData.game.status,
          })
        }
      } else {
        const data = await res.json()
        if (data.game) {
          const game = data.game
          if (game.status === 'won' || game.status === 'lost') {
            const totalProfit = (game.history || []).reduce(
              (sum: number, h: HistoryItem) => sum + (h.netIncome || 0),
              0
            )
            router.replace(
              `/gameover?won=${game.status === 'won'}&cash=${game.cash}&profit=${totalProfit}&year=${game.year}&quarter=${game.quarter}`
            )
            return
          }
          setGameState({
            cash: game.cash,
            engineers: game.engineers,
            salesStaff: game.sales_staff,
            productQuality: game.product_quality,
            year: game.year,
            quarter: game.quarter,
            history: game.history || [],
            status: game.status,
          })
        }
      }
    } catch {
      console.error('Failed to load game')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/login')
        return
      }
      setUserId(session.user.id)
      await loadGame(session.user.id)
    }
    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === 'SIGNED_OUT') {
          router.replace('/login')
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [router, loadGame])

  const advanceTurn = async () => {
    if (!userId || !gameState) return
    setIsProcessing(true)
    setLastResults(null)

    try {
      const res = await fetch('/api/game/advance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          decisions: {
            price: decisions.price,
            newEngineers: decisions.newEngineers,
            newSales: decisions.newSales,
            salaryPct: decisions.salaryPct,
          },
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        if (data.error === 'Game is already over') {
          const loadRes = await fetch('/api/game/load', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId }),
          })
          const loadData = await loadRes.json()
          if (loadData.game) {
            const g = loadData.game
            const profit = (g.history || []).reduce(
              (sum: number, h: HistoryItem) => sum + (h.netIncome || 0), 0
            )
            router.replace(
              `/gameover?won=${g.status === 'won'}&cash=${g.cash}&profit=${profit}&year=${g.year}&quarter=${g.quarter}`
            )
          }
        }
        setIsProcessing(false)
        return
      }

      const game = data.game
      const results = data.results

      setLastResults({
        revenue: results.revenue,
        netIncome: results.netIncome,
        units: results.units,
        totalPayroll: results.totalPayroll,
        hiringCost: results.hiringCost,
      })

      if (game.status === 'won' || game.status === 'lost') {
        setGameState({
          cash: game.cash,
          engineers: game.engineers,
          salesStaff: game.sales_staff,
          productQuality: game.product_quality,
          year: game.year,
          quarter: game.quarter,
          history: game.history || [],
          status: game.status,
        })
        setTimeout(() => {
          router.push(
            `/gameover?won=${game.status === 'won'}&cash=${game.cash}&profit=${results.totalProfit}&year=${game.year}&quarter=${game.quarter}`
          )
        }, 1500)
        setIsProcessing(false)
        return
      }

      setGameState({
        cash: game.cash,
        engineers: game.engineers,
        salesStaff: game.sales_staff,
        productQuality: game.product_quality,
        year: game.year,
        quarter: game.quarter,
        history: game.history || [],
        status: game.status,
      })

      setDecisions((prev) => ({
        ...prev,
        newEngineers: 0,
        newSales: 0,
      }))
    } catch {
      console.error('Network error during advance')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.clear()
    window.location.href = '/login'
  }

  if (loading || !gameState) {
    return (
      <div className={styles.container}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: '#A1A1AA', fontSize: '16px' }}>
          Loading game...
        </div>
      </div>
    )
  }

  const hiringCost = (decisions.newEngineers + decisions.newSales) * 5000

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.logo}>🚀</span>
          <span className={styles.title}>StartupSim</span>
        </div>
        <div className={styles.headerCenter}>
          <div className={styles.timeBox}>
            <span className={styles.timeLabel}>Year</span>
            <span className={styles.timeValue}>{gameState.year}</span>
          </div>
          <div className={styles.timeBox}>
            <span className={styles.timeLabel}>Quarter</span>
            <span className={styles.timeValue}>Q{gameState.quarter}</span>
          </div>
        </div>
        <button className={styles.logoutButton} onClick={handleLogout}>
          Logout
        </button>
      </header>

      <main className={styles.main}>
        <div className={styles.leftColumn}>
          <div className={styles.cashCard}>
            <div className={styles.cashHeader}>
              <div>
                <span className={styles.cashLabel}>Cash on Hand</span>
                <h2 className={`${styles.cashValue} ${gameState.cash < 0 ? styles.negative : ''}`}>
                  ${gameState.cash >= 1000000 || gameState.cash <= -1000000
                    ? (gameState.cash / 1000000).toFixed(2) + 'M'
                    : gameState.cash.toLocaleString()
                  }
                </h2>
              </div>
              <div className={styles.qualityBox}>
                <span className={styles.qualityLabel}>Product Quality</span>
                <span className={styles.qualityValue}>{gameState.productQuality.toFixed(1)}/100</span>
              </div>
            </div>

            {lastResults && (
              <div className={styles.resultsRow}>
                <div className={styles.resultItem}>
                  <span className={styles.resultLabel}>Revenue</span>
                  <span className={styles.resultValue} style={{ color: '#3B82F6' }}>
                    ${lastResults.revenue.toLocaleString()}
                  </span>
                </div>
                <div className={styles.resultItem}>
                  <span className={styles.resultLabel}>Net Income</span>
                  <span className={styles.resultValue} style={{ color: lastResults.netIncome >= 0 ? '#22C55E' : '#EF4444' }}>
                    ${lastResults.netIncome.toLocaleString()}
                  </span>
                </div>
                <div className={styles.resultItem}>
                  <span className={styles.resultLabel}>Units Sold</span>
                  <span className={styles.resultValue} style={{ color: '#A78BFA' }}>
                    {lastResults.units.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            <div className={styles.chartsRow}>
              <div className={styles.chartBox}>
                <span className={styles.chartLabel}>Cash History</span>
                <div className={styles.chartBars}>
                  {gameState.history.map((h: HistoryItem, i: number) => (
                    <div
                      key={i}
                      className={styles.chartBar}
                      style={{
                        height: `${Math.max(10, Math.min(100, (h.cash / 1000000) * 50))}%`,
                        background: h.cash >= 0 ? '#22C55E' : '#EF4444',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className={styles.chartBox}>
                <span className={styles.chartLabel}>Revenue</span>
                <div className={styles.chartBars}>
                  {gameState.history.map((h: HistoryItem, i: number) => (
                    <div
                      key={i}
                      className={styles.chartBar}
                      style={{
                        height: `${Math.max(10, Math.min(100, (h.revenue / 100000) * 30))}%`,
                        background: '#3B82F6',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className={styles.chartBox}>
                <span className={styles.chartLabel}>Net Income</span>
                <div className={styles.chartBars}>
                  {gameState.history.map((h: HistoryItem, i: number) => (
                    <div
                      key={i}
                      className={styles.chartBar}
                      style={{
                        height: `${Math.max(10, Math.min(100, Math.abs(h.netIncome) / 50000 * 30))}%`,
                        background: h.netIncome >= 0 ? '#A78BFA' : '#EF4444',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className={styles.headcountCard}>
            <span className={styles.headcountLabel}>Headcount</span>
            <div className={styles.headcountRow}>
              <div className={styles.headcountItem}>
                <span className={styles.headcountValue} style={{ color: '#22C55E' }}>
                  {gameState.engineers}
                </span>
                <span className={styles.headcountTitle}>Engineers</span>
              </div>
              <div className={styles.headcountItem}>
                <span className={styles.headcountValue} style={{ color: '#F59E0B' }}>
                  {gameState.salesStaff}
                </span>
                <span className={styles.headcountTitle}>Sales</span>
              </div>
              <div className={styles.headcountItem}>
                <span className={styles.headcountValue} style={{ color: '#FAFAFA' }}>
                  {gameState.engineers + gameState.salesStaff}
                </span>
                <span className={styles.headcountTitle}>Total</span>
              </div>
            </div>
          </div>

          <div className={styles.officeCard}>
            <div className={styles.officeHeader}>
              <span className={styles.officeTitle}>Office Floor</span>
              <div className={styles.officeLegend}>
                <span className={styles.legendItem}><span className={styles.dotGreen}></span> Engineering</span>
                <span className={styles.legendItem}><span className={styles.dotYellow}></span> Sales</span>
              </div>
            </div>
            <div className={styles.officeFloor}>
              <div className={styles.officeSection}>
                <span className={styles.sectionLabel}>Engineering Wing</span>
                <div className={styles.desksGrid}>
                  {Array(Math.max(10, gameState.engineers)).fill(null).map((_, i) => (
                    <div
                      key={i}
                      className={`${styles.desk} ${i < gameState.engineers ? styles.deskEngineer : styles.deskEmpty}`}
                    >
                      {i < gameState.engineers && <div className={styles.person}></div>}
                    </div>
                  ))}
                </div>
              </div>
              <div className={styles.officeDivider}></div>
              <div className={styles.officeSection}>
                <span className={styles.sectionLabel}>Sales &amp; Admin</span>
                <div className={styles.desksGrid}>
                  {Array(Math.max(10, gameState.salesStaff)).fill(null).map((_, i) => (
                    <div
                      key={i}
                      className={`${styles.desk} ${i < gameState.salesStaff ? styles.deskSales : styles.deskEmpty}`}
                    >
                      {i < gameState.salesStaff && <div className={styles.personSales}></div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.rightColumn}>
          <div className={styles.decisionCard}>
            <h2 className={styles.decisionTitle}>Quarterly Decisions</h2>

            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.sliderLabel}>Unit Price</label>
                <span className={styles.sliderValue}>${decisions.price}</span>
              </div>
              <input
                type="range"
                min="100"
                max="2000"
                step="50"
                value={decisions.price}
                onChange={(e) => setDecisions({ ...decisions, price: parseInt(e.target.value) })}
                className={styles.slider}
              />
            </div>

            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.sliderLabel}>Hire Engineers</label>
                <span className={styles.sliderValueGreen}>+{decisions.newEngineers}</span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                value={decisions.newEngineers}
                onChange={(e) => setDecisions({ ...decisions, newEngineers: parseInt(e.target.value) })}
                className={styles.sliderGreen}
              />
            </div>

            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.sliderLabel}>Hire Sales Staff</label>
                <span className={styles.sliderValueYellow}>+{decisions.newSales}</span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                value={decisions.newSales}
                onChange={(e) => setDecisions({ ...decisions, newSales: parseInt(e.target.value) })}
                className={styles.sliderYellow}
              />
            </div>

            <div className={styles.sliderGroup}>
              <div className={styles.sliderHeader}>
                <label className={styles.sliderLabel}>Salary (% of industry avg)</label>
                <span className={styles.sliderValuePurple}>{decisions.salaryPct}%</span>
              </div>
              <input
                type="range"
                min="50"
                max="150"
                step="5"
                value={decisions.salaryPct}
                onChange={(e) => setDecisions({ ...decisions, salaryPct: parseInt(e.target.value) })}
                className={styles.sliderPurple}
              />
              <span className={styles.salaryNote}>
                ${((decisions.salaryPct / 100) * INDUSTRY_AVG_SALARY).toLocaleString()}/person/quarter
              </span>
            </div>

            {hiringCost > 0 && (
              <div className={styles.hiringCost}>
                Hiring cost: ${hiringCost.toLocaleString()} (one-time)
              </div>
            )}

            <button
              onClick={advanceTurn}
              disabled={isProcessing || gameState.status !== 'playing'}
              className={styles.advanceButton}
            >
              {isProcessing ? 'Processing...' : 'Advance Quarter →'}
            </button>

            <div className={styles.gameInfo}>
              <strong>Game Info:</strong><br />
              • Reach Year 10 with positive cash to win<br />
              • Cash ≤ 0 = bankruptcy<br />
              • Engineers improve product quality<br />
              • Sales staff increase units sold
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useState, useEffect, Suspense } from 'react'
import { supabase } from '../../lib/supabase'
import styles from './gameover.module.css'

function GameOverContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [resetting, setResetting] = useState(false)

  const won = searchParams.get('won') === 'true'
  const finalCash = parseInt(searchParams.get('cash') || '0')
  const totalProfit = parseInt(searchParams.get('profit') || '0')
  const year = searchParams.get('year') || '1'
  const quarter = searchParams.get('quarter') || '1'

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/login')
      }
    }
    checkAuth()
  }, [router])

  const handlePlayAgain = async () => {
    setResetting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/login')
        return
      }

      await fetch('/api/game/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: session.user.id }),
      })

      router.replace('/game')
    } catch {
      console.error('Failed to reset game')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className={`${styles.container} ${won ? styles.winBg : styles.loseBg}`}>
      <div className={styles.content}>

        <div className={styles.icon}>
          {won ? '🏆' : '💸'}
        </div>

        <h1 className={`${styles.title} ${won ? styles.titleWin : styles.titleLose}`}>
          {won ? 'IPO SUCCESS!' : 'BANKRUPT'}
        </h1>

        <p className={styles.subtitle}>
          {won
            ? 'Congratulations! You built a successful startup over 10 years.'
            : `Your startup ran out of cash at Year ${year} Q${quarter}.`
          }
        </p>

        <div className={styles.statsRow}>
          <div className={styles.statBox}>
            <span className={styles.statLabel}>Final Cash</span>
            <span className={`${styles.statValue} ${finalCash >= 0 ? styles.positive : styles.negative}`}>
              ${(finalCash / 1000000).toFixed(2)}M
            </span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statLabel}>Cumulative Profit</span>
            <span className={`${styles.statValue} ${totalProfit >= 0 ? styles.positive : styles.negative}`}>
              ${(totalProfit / 1000000).toFixed(2)}M
            </span>
          </div>
        </div>

        <button
          onClick={handlePlayAgain}
          className={styles.playAgainButton}
          disabled={resetting}
        >
          {resetting ? 'Resetting...' : won ? 'Play Again' : 'Try Again'}
        </button>

        {!won && (
          <div className={styles.tips}>
            <strong>Tips for next time:</strong>
            <ul>
              <li>Don&apos;t hire too fast - payroll adds up quickly</li>
              <li>Balance price with demand</li>
              <li>Engineers improve quality, which drives demand</li>
              <li>Sales staff help convert demand into revenue</li>
            </ul>
          </div>
        )}

        {won && (
          <div className={styles.winMessage}>
            You&apos;ve proven you can build and scale a tech startup!
          </div>
        )}

      </div>
    </div>
  )
}

export default function GameOverPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', background: '#020617', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
        Loading...
      </div>
    }>
      <GameOverContent />
    </Suspense>
  )
}
'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'
import styles from './login.module.css'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  // Check if user is already logged in
  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        router.replace('/game')
      } else {
        setCheckingSession(false)
      }
    }
    checkSession()
  }, [router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    if (data.session) {
      // Ensure a game exists for this user
      await fetch('/api/game/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: data.session.user.id }),
      })
      router.replace('/game')
    }
    setLoading(false)
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    // If Supabase auto-confirms (no email confirm required), session exists immediately
    if (data.session) {
      // Create a game for the new user
      await fetch('/api/game/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: data.session.user.id }),
      })
      router.replace('/game')
    } else {
      setError('Check your email to confirm your account!')
    }
    setLoading(false)
  }

  // Show nothing while checking session (prevents flash)
  if (checkingSession) {
    return (
      <div className={styles.container}>
        <div className={styles.wrapper}>
          <div className={styles.card}>
            <div className={styles.logoSection}>
              <div className={styles.logo}>🚀</div>
              <h1 className={styles.title}>StartupSim</h1>
              <p className={styles.subtitle}>Loading...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.wrapper}>

        {/* Card */}
        <div className={styles.card}>

          {/* Logo */}
          <div className={styles.logoSection}>
            <div className={styles.logo}>🚀</div>
            <h1 className={styles.title}>StartupSim</h1>
            <p className={styles.subtitle}>
              Build your tech empire, one quarter at a time
            </p>
          </div>

          {/* Form */}
          <form className={styles.form} onSubmit={handleLogin}>

            {/* Email */}
            <div className={styles.inputGroup}>
              <label className={styles.label}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@startup.com"
                className={styles.input}
                required
              />
            </div>

            {/* Password */}
            <div className={styles.inputGroup}>
              <label className={styles.label}>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={styles.input}
                required
                minLength={6}
              />
            </div>

            {/* Error Message */}
            {error && (
              <div className={`${styles.message} ${
                error.includes('Check your email')
                  ? styles.success
                  : styles.error
              }`}>
                {error}
              </div>
            )}

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className={styles.loginButton}
            >
              {loading ? 'Loading...' : 'Login →'}
            </button>

            {/* Divider */}
            <div className={styles.divider}>
              <span className={styles.dividerLine}></span>
              <span className={styles.dividerText}>or</span>
              <span className={styles.dividerLine}></span>
            </div>

            {/* Sign Up Button */}
            <button
              type="button"
              onClick={handleSignUp}
              disabled={loading}
              className={styles.signupButton}
            >
              Create Account
            </button>
          </form>

          {/* Footer */}
          <p className={styles.footer}>
            Survive 10 years. Don&apos;t go bankrupt. 💰
          </p>
        </div>

        {/* Bottom Text */}
        <p className={styles.credit}>
          Inspired by MIT CleanStart Simulation
        </p>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { callFunction } from './api'
import { supabase } from './supabase'
import { Button, PapelPicado } from './ui'

const UTRGV_EMAIL = /^[^@\s]+@utrgv\.edu$/i
const input = 'w-full rounded-2xl border-2 border-line bg-panel px-4 py-3 text-lg outline-none focus:border-accent'

// The reviewers' sign-in (the same one every PLTL review page uses): a @utrgv.edu email on the reviewer list gets a
// sign-in link (or a code to type, when the email is opened on another device). No password.
export default function ReviewSignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function sendLink(event) {
    event.preventDefault()
    setError('')
    const clean = email.trim().toLowerCase()
    if (!UTRGV_EMAIL.test(clean)) { setError('Use your @utrgv.edu email address.'); return }
    setBusy(true)
    try {
      const access = await callFunction('review-access', { email: clean }, 'Could not check your reviewer access.')
      if (!access.authorized) { setError('This email is not authorized to review. Ask the supervisor to add it.'); setBusy(false); return }
    } catch (e) {
      setBusy(false)
      setError(e.message)
      return
    }
    const { error: authError } = await supabase.auth.signInWithOtp({ email: clean, options: { emailRedirectTo: `${window.location.origin}/review` } })
    setBusy(false)
    if (authError) setError(authError.message)
    else { setEmail(clean); setSent(true) }
  }

  async function verifyCode(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const { error: authError } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' })
    setBusy(false)
    if (authError) setError(authError.message)
  }

  return (
    <main className="flex min-h-dvh flex-col text-ink">
      <PapelPicado />
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md">
          <a href="/" className="mb-3 inline-block text-sm font-bold text-info hover:underline">← Back to the game</a>
          <div className="paper rounded-3xl p-6">
            <h1 className="marquee text-center text-4xl">Card Review</h1>
            <p className="mt-1 text-center text-xs font-bold uppercase tracking-[0.3em] text-muted">PLTL ¡Buena!</p>
            {!sent ? (
              <form onSubmit={sendLink} className="mt-5 space-y-3">
                <p className="text-center text-muted">Reviewers sign in with their UTRGV email. We&apos;ll email you a sign-in link, so there&apos;s no password.</p>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@utrgv.edu" aria-label="Your UTRGV email" required className={input} />
                <Button className="w-full" disabled={busy}>{busy ? 'Checking…' : '🔑 Email me a sign-in link'}</Button>
              </form>
            ) : (
              <form onSubmit={verifyCode} className="mt-5 space-y-3">
                <p className="text-center">Check <b className="text-info">{email}</b> and click the sign-in link.</p>
                <p className="text-center text-sm text-muted">Opened it on another device? Enter the code from the email instead:</p>
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="000000" aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" className={`${input} text-center text-2xl tracking-[0.5em]`} />
                <Button variant="teal" className="w-full" disabled={busy || code.trim().length < 6}>{busy ? 'Checking…' : 'Sign in with code'}</Button>
                <button type="button" onClick={() => { setSent(false); setCode('') }} className="w-full text-sm font-bold text-info">Use a different email</button>
              </form>
            )}
            {error && <p role="alert" className="mt-4 rounded-2xl bg-bad-soft p-2 text-center text-sm font-bold text-bad">{error}</p>}
          </div>
        </div>
      </div>
    </main>
  )
}

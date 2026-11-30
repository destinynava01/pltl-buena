import { useCallback, useEffect, useState } from 'react'
import { bnPlay, watchGame } from './api'
import { patternOf, SITE_NAME } from './config'
import { playBean, playBuena, playOut } from './voice'
import { Bean, Button, CallCard, CenterCard, Label, PapelPicado, PatternPicture, Square } from './ui'

const STORAGE_KEY = 'bnStudent'
const DEVICE_KEY = 'bnDevice'
const field = 'w-full rounded-2xl border-2 border-line bg-panel px-4 py-3 text-center text-xl font-bold text-ink outline-none focus:border-accent'

function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEVICE_KEY, id) }
    return id
  } catch {
    return crypto.randomUUID()
  }
}
const readSaved = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') } catch { return null } }
const writeSaved = (v) => { try { v ? localStorage.setItem(STORAGE_KEY, JSON.stringify(v)) : localStorage.removeItem(STORAGE_KEY) } catch { /* blocked */ } }
// A round's beans live on the phone (so a refresh keeps them) until ¡Buena! sends them to be checked
const beansKey = (saved, round) => `bnBeans:${saved.playerId}:${round}`
const readBeans = (saved, round) => { try { return JSON.parse(localStorage.getItem(beansKey(saved, round)) || '[]') } catch { return [] } }
const writeBeans = (saved, round, beans) => { try { localStorage.setItem(beansKey(saved, round), JSON.stringify(beans)) } catch { /* blocked */ } }

export default function StudentJoin() {
  const [saved, setSaved] = useState(readSaved)
  const [notice, setNotice] = useState('')
  const leave = (message = '') => { writeSaved(null); setSaved(null); setNotice(message) }
  if (!saved) return <JoinForm notice={notice} onJoined={(s) => { writeSaved(s); setSaved(s); setNotice('') }} />
  return <Play saved={saved} onLeave={leave} />
}

function JoinForm({ notice, onJoined }) {
  const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get('code')?.toUpperCase() ?? '')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function join(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const d = await bnPlay({ action: 'join', join_code: code, display_name: name, device_id: deviceId() })
      onJoined({ playerId: d.player.id, gameId: d.game.id })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <CenterCard title={SITE_NAME}>
      <p className="mt-2 text-muted">Ready for your board?</p>
      {notice && <p className="mt-3 rounded-2xl bg-warn-soft px-3 py-2 text-sm font-semibold text-warn">{notice}</p>}
      <form onSubmit={join} className="mt-5 space-y-3">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Game code" maxLength={6} className={`${field} tracking-[0.4em]`} aria-label="Game code" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={40} className={field} aria-label="Your name" />
        {error && <p className="font-bold text-bad">{error}</p>}
        <Button className="w-full" disabled={busy || code.length !== 6 || !name.trim()}>{busy ? 'Joining…' : 'Join'}</Button>
      </form>
    </CenterCard>
  )
}

function Play({ saved, onLeave }) {
  const [state, setState] = useState(null)
  const [beanState, setBeanState] = useState({ round: -1, list: [] }) // this round's beans (kept on the phone)
  const [messageState, setMessage] = useState(null) // { round, kind, text, wrong? }
  const [busy, setBusy] = useState(false)

  const check = useCallback(() => bnPlay({ action: 'status', player_id: saved.playerId, device_id: deviceId() })
    .then((d) => {
      if (d.ended) return onLeave('That game has ended. Join another with a new code.')
      setState(d)
    })
    .catch((e) => { if (/not found/i.test(e.message)) onLeave('You were removed from the game. Join again with the code.') }), [saved, onLeave])

  useEffect(() => {
    check()
    return watchGame(saved.gameId, ['state', 'lobby', 'closed'], check, 5000)
  }, [check, saved.gameId])

  // Each round has its own beans and messages: a new round starts with none
  const round = state?.game.round ?? 0
  const beans = beanState.round === round ? beanState.list : readBeans(saved, round)
  const message = messageState?.round === round ? messageState : null

  if (!state) return <CenterCard title={SITE_NAME}><p className="mt-4 text-muted">Finding your seat…</p></CenterCard>
  const g = state.game
  const me = state.player

  if (g.status === 'setup' || !state.board) {
    return (
      <CenterCard title={SITE_NAME}>
        <p className="mt-3 text-xl font-semibold">Hi, {me.name}!</p>
        <p className="mt-2 text-muted">{g.status === 'finished' ? 'The game is over. Thanks for playing!' : 'Your board comes when the leader deals. Get ready to listen for the clues.'}</p>
        <div className="mt-4 flex justify-center gap-1">{[0, 1, 2].map((i) => <Bean key={i} className="h-6 w-7" />)}</div>
        <button type="button" onClick={() => onLeave()} className="mt-6 text-sm text-muted hover:text-ink">Leave game</button>
      </CenterCard>
    )
  }

  const pattern = patternOf(g.pattern)
  const calling = g.round_status === 'calling'
  const out = me.out
  const canTap = calling && !out

  function toggle(cell) {
    if (!canTap) return
    const next = beans.includes(cell) ? beans.filter((c) => c !== cell) : [...beans, cell]
    setBeanState({ round, list: next })
    writeBeans(saved, round, next)
    playBean()
  }

  async function buena() {
    setBusy(true)
    try {
      const d = await bnPlay({ action: 'buena', player_id: saved.playerId, device_id: deviceId(), round, marked: beans })
      if (d.result === 'win') playBuena()
      if (d.result === 'out') playOut()
      setMessage({ round, kind: d.result, text: d.message, wrong: d.wrong ?? [] })
      check()
    } catch (e) {
      setMessage({ round, kind: 'error', text: e.message })
      check()
    } finally {
      setBusy(false)
    }
  }

  const winner = state.winner
  return (
    <main className={`min-h-dvh text-ink ${message?.kind === 'out' ? 'shake' : ''}`}>
      <PapelPicado />
      <div className="mx-auto max-w-md space-y-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PatternPicture cells={pattern.show} className="h-10 w-10" />
            <div>
              <Label>Round {g.round}</Label>
              <p className="font-display text-lg leading-tight text-accent">{pattern.name}</p>
            </div>
          </div>
          <p className="text-right text-sm"><b>{me.name}</b><br /><span className="text-accent">{me.wins ? `★ ${me.wins}` : ''}</span></p>
        </div>

        {calling && (state.current ? <CallCard call={state.current} /> : <p className="rounded-2xl bg-panel p-4 text-center font-semibold text-muted">Look at your board. The first card is coming…</p>)}
        {!calling && winner && (
          <div className={`pop rounded-3xl p-4 text-center ${winner.me ? 'bg-ok-soft' : 'bg-panel'}`}>
            <p className="marquee text-4xl">¡Buena!</p>
            <p className="font-display text-xl">{winner.me ? 'You won the round!' : `${winner.name} won the round`}</p>
            <p className="text-sm text-muted">Next round soon. Look up at the projector to go over the cards.</p>
          </div>
        )}
        {!calling && !winner && <p className="rounded-2xl bg-panel p-4 text-center font-semibold text-muted">Round over. Next round soon.</p>}

        {out && calling && <p className="rounded-2xl bg-bad-soft px-3 py-2 text-center font-bold text-bad">You&apos;re out this round: a bean was on a card that wasn&apos;t called. Keep listening for the next round!</p>}

        <div className={`paper rounded-3xl p-2 ${out ? 'opacity-50' : ''}`}>
          <div className="grid grid-cols-5 gap-1">
            {state.board.map((sq, i) => (
              <Square key={i} index={i} square={sq} marked={beans.includes(i)} wrong={message?.kind === 'out' && message.wrong?.includes(i)}
                highlight={!calling && winner?.me && winner.cells?.includes(i)} onClick={canTap && i !== 12 ? () => toggle(i) : undefined} />
            ))}
          </div>
        </div>

        {message && message.kind !== 'win' && (
          <p className={`rounded-2xl px-3 py-2 text-center font-semibold ${message.kind === 'out' || message.kind === 'error' ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn'}`}>{message.text}</p>
        )}
        {calling && !out && (
          <Button className="w-full text-3xl" disabled={busy || beans.length === 0} onClick={buena}>{busy ? 'Checking…' : '¡Buena!'}</Button>
        )}
        <p className="text-center text-xs text-muted">Tap a square to drop a bean; tap again to take it back. Only mark cards that were called!</p>
        <p className="text-center"><button type="button" onClick={() => onLeave()} className="text-sm text-muted hover:text-ink">Leave game</button></p>
      </div>
    </main>
  )
}

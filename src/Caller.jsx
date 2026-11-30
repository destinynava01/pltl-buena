import { useCallback, useEffect, useRef, useState } from 'react'
import { bnGame, watchGame } from './api'
import HowToPlay from './HowToPlay'
import { SLIDES as HOW_TO_SLIDES } from './howToSlides'
import { AUTO_CALL, patternOf, SITE_NAME } from './config'
import { canSpeak, playBuena, playCard, sayClue, setSoundOn, setVoiceOn, soundOn, voiceOn } from './voice'
import FlagCard from './FlagCard'
import Results from './Results'
import MathText from './MathText'
import QuestionImage from './questions/QuestionImage'
import { Board, Button, CallCard, Label, Panel, PapelPicado, PatternPicture } from './ui'

// The projector: the caller's table. One card at a time, by its clue (never the answer). The leader calls the next
// card (or lets the caller do it every few seconds); students mark their own boards on their phones. When someone's
// ¡Buena! checks out, the round ends: the winner's board, then every card that was called, with its answer.
export default function Caller({ session, onLobby, onNewGame }) {
  const [board, setBoard] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [auto, setAuto] = useState(null) // seconds between calls, or null
  const [voice, setVoice] = useState(voiceOn)
  const [sound, setSound] = useState(soundOn)
  const [flagging, setFlagging] = useState(null)
  const lastCall = useRef(null)
  const lastWinner = useRef(null)

  const call = useCallback((payload) => bnGame({ ...payload, game_id: session.gameId, host_token: session.hostToken }), [session])
  const load = useCallback(() => call({ action: 'board' }).then((d) => { setBoard(d); setError('') }).catch((e) => setError(e.message)), [call])

  useEffect(() => {
    load()
    return watchGame(session.gameId, ['state', 'lobby'], load, 6000)
  }, [load, session.gameId])

  // A new card: the flourish and the clue read aloud. A new winner: the fanfare.
  const current = board?.current
  useEffect(() => {
    if (!current || lastCall.current === `${board.game.round}-${current.number}`) return
    lastCall.current = `${board.game.round}-${current.number}`
    playCard()
    sayClue(current.text)
  }, [current, board?.game.round])
  const winnerName = board?.winner?.name
  useEffect(() => {
    if (!winnerName || lastWinner.current === `${board.game.round}`) return
    lastWinner.current = `${board.game.round}`
    playBuena()
  }, [winnerName, board?.game.round])

  async function act(payload) {
    setBusy(true)
    try {
      await call(payload)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // The caller calls by itself every few seconds while a round is on
  const calling = board?.game.round_status === 'calling'
  const allCalled = board && board.game.calls >= board.game.deck_size
  useEffect(() => {
    if (!auto || !calling || allCalled) return undefined
    const id = setInterval(() => { call({ action: 'call' }).then(load).catch(() => {}) }, auto * 1000)
    return () => clearInterval(id)
  }, [auto, calling, allCalled, call, load])

  if (!board) return <main className="flex min-h-dvh items-center justify-center"><p className="font-display text-2xl text-muted">{error || 'Shuffling the deck…'}</p></main>
  if (board.game.status === 'finished') return <Results call={call} onNewGame={onNewGame} />

  const g = board.game
  const pattern = patternOf(g.pattern)
  const over = g.round_status === 'over'
  const standings = [...board.players].sort((a, b) => b.wins - a.wins)

  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      <HowToPlay site="buena" gameId={session.gameId} name={SITE_NAME} accent="#d6336c" slides={HOW_TO_SLIDES} autoOpen={false} />
      <div className="mx-auto max-w-7xl p-4 sm:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <h1 className="marquee text-5xl">{SITE_NAME}</h1>
            <div>
              <p className="rounded-full bg-accent px-3 py-0.5 font-display text-lg tracking-widest text-white">Join: {g.join_code}</p>
              <p className="mt-1 text-sm text-muted">{g.course_name} · {board.players.length} player{board.players.length === 1 ? '' : 's'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canSpeak() && <Button variant="outline" className="!px-3 !py-2 !text-base" onClick={() => { setVoiceOn(!voice); setVoice(!voice) }}>{voice ? '🗣️ Reading aloud' : '🔇 Not reading'}</Button>}
            <Button variant="outline" className="!px-3 !py-2 !text-base" onClick={() => { setSoundOn(!sound); setSound(!sound) }}>{sound ? '🔔 Sound' : '🔕 Quiet'}</Button>
            <Button variant="outline" className="!px-3 !py-2 !text-base" onClick={onLobby}>Lobby</Button>
            <Button variant="outline" className="!px-3 !py-2 !text-base" disabled={busy} onClick={() => window.confirm('End the game and show the results?') && act({ action: 'end_game' })}>End game</Button>
          </div>
        </header>
        {error && <p className="mt-3 rounded-2xl bg-bad-soft px-4 py-2 font-bold text-bad">{error}</p>}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-5">
            <Panel className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <PatternPicture cells={pattern.show} className="h-16 w-16" />
                <div>
                  <Label>Round {g.round}</Label>
                  <p className="font-display text-3xl text-accent">{pattern.name}</p>
                  <p className="text-sm text-muted">{pattern.what}</p>
                </div>
              </div>
              <p className="text-right font-display text-2xl">{g.calls}<span className="text-lg text-muted"> / {g.deck_size} cards called</span></p>
            </Panel>

            {!over ? (
              <>
                {current ? <CallCard call={current} big /> : (
                  <div className="cardframe rounded-3xl p-10 text-center" style={{ '--frame': '#f2a20c' }}>
                    <p className="font-display text-4xl text-accent">Boards are dealt!</p>
                    <p className="mt-2 text-xl text-muted">Everyone, look at your board. Then call the first card.</p>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Button className="flex-1 text-2xl" disabled={busy || allCalled} onClick={() => act({ action: 'call' })}>{allCalled ? 'Every card is called' : current ? '🃏 Next card' : '🃏 Call the first card'}</Button>
                  <div className="flex items-center gap-1 rounded-2xl border-2 border-line bg-card p-1 text-sm font-bold">
                    <span className="px-2 text-muted">Auto</span>
                    {AUTO_CALL.map((s) => (
                      <button key={String(s)} type="button" onClick={() => setAuto(s)} className={`rounded-xl px-3 py-1.5 ${auto === s ? 'bg-teal text-white' : 'hover:bg-hover'}`}>{s ? `${s}s` : 'Off'}</button>
                    ))}
                  </div>
                  <Button variant="outline" disabled={busy} onClick={() => window.confirm('End this round with no winner?') && act({ action: 'end_round' })}>End round</Button>
                </div>
              </>
            ) : (
              <RoundOver board={board} busy={busy} onNext={() => { setAuto(null); act({ action: 'next_round' }) }} onFlag={setFlagging} />
            )}
          </div>

          <Panel>
            <Label>Players</Label>
            <ul className="mt-2 space-y-1.5">
              {standings.map((p) => (
                <li key={p.id} className={`flex items-center justify-between rounded-xl px-3 py-1.5 ${p.out ? 'bg-bad-soft text-muted line-through' : 'bg-panel'}`}>
                  <span className="font-semibold">{p.name}</span>
                  <span className="font-display text-accent">{p.wins ? '★'.repeat(Math.min(p.wins, 5)) + (p.wins > 5 ? ` ${p.wins}` : '') : ''}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">★ = rounds won. Crossed out = out this round (a bean on a card that wasn&apos;t called).</p>
          </Panel>
        </div>
      </div>
      {flagging && <FlagCard call={call} card={flagging} onClose={() => setFlagging(null)} />}
    </main>
  )
}

function RoundOver({ board, busy, onNext, onFlag }) {
  const w = board.winner
  return (
    <div className="space-y-5">
      <Panel className="text-center">
        {w ? (
          <>
            <p className="pop marquee text-6xl">¡Buena!</p>
            <p className="mt-2 font-display text-3xl">{w.name} wins the round</p>
            <div className="mx-auto mt-4 max-w-md"><Board squares={w.board} marked={w.cells} size="big" /></div>
          </>
        ) : <p className="font-display text-3xl text-muted">Round over: no winner this time</p>}
        <Button variant="teal" className="mt-5 text-2xl" disabled={busy} onClick={onNext}>🫘 Deal new boards</Button>
      </Panel>
      {board.called?.length > 0 && (
        <Panel>
          <h2 className="font-display text-2xl text-accent">Every card called this round</h2>
          <p className="text-sm text-muted">Go over the ones that tripped people up. Something wrong with a card? Flag it for the reviewers.</p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {board.called.map((c) => (
              <li key={c.number} className="flex gap-3 rounded-2xl bg-panel p-3">
                <span className="font-display text-muted">{c.number}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg text-teal">{c.face}</p>
                  {c.image && <QuestionImage path={c.image} className="mt-1 max-h-20" />}
                  <p className="text-sm"><MathText text={c.clue} /></p>
                </div>
                <button type="button" onClick={() => onFlag(c)} className="self-start text-xs font-bold text-muted hover:text-bad" aria-label={`Flag card ${c.number}`}>🚩</button>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  )
}

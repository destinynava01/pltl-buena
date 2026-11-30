import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { bnGame, watchGame } from './api'
import HowToPlay from './HowToPlay'
import { SLIDES as HOW_TO_SLIDES } from './howToSlides'
import { BOARD_CARDS, HUB_URL, PATTERNS, SITE_NAME } from './config'
import { saveSession } from './session'
import { Button, Label, Panel, PapelPicado, PatternPicture } from './ui'

const chip = (on) => `rounded-2xl border-2 px-3 py-2 text-left text-sm font-semibold transition ${on ? 'border-accent bg-accent-soft' : 'border-line bg-panel hover:bg-hover'}`

// Leader lobby: create the game -> students join -> course, professor, chapters -> patterns -> start
export default function Lobby({ onStart, onOpenGame, hasGame, resume, onCloseGame }) {
  const [session, setSession] = useState(resume?.session ?? null)
  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const [catalogTry, setCatalogTry] = useState(0)
  const [subjectName, setSubjectName] = useState('')
  const [courseName, setCourseName] = useState('')
  const [professorName, setProfessorName] = useState('')
  const [picked, setPicked] = useState([])
  const [useBank, setUseBank] = useState(true)
  const [patterns, setPatterns] = useState(['line'])
  const [random, setRandom] = useState(false) // each round draws a random pattern (from the picked ones, or any)
  const [players, setPlayers] = useState([])
  const [busy, setBusy] = useState(false)
  const [guide, setGuide] = useState(false)
  const [error, setError] = useState('')

  // The chapters (retried a few times on its own, so one dropped connection doesn't leave the lobby stuck)
  useEffect(() => {
    let live = true
    async function load() {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const d = await bnGame({ action: 'catalog' })
          if (live) { setCatalog(d.courses); setCatalogError('') }
          return
        } catch (e) {
          if (attempt === 3) { if (live) setCatalogError(e.message); return }
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
          if (!live) return
        }
      }
    }
    load()
    return () => { live = false }
  }, [catalogTry])

  useEffect(() => {
    if (!session) return undefined
    const load = () => bnGame({ action: 'list_players', game_id: session.gameId, host_token: session.hostToken }).then((d) => setPlayers(d.players)).catch(() => {})
    load()
    return watchGame(session.gameId, ['lobby'], load, 10000)
  }, [session])

  const course = catalog?.find((c) => c.course_name === courseName)
  const professor = course?.professors.find((p) => p.professor_name === professorName)
  const topics = professor?.topics ?? []
  // Squares available (cards, plus bank answers when switched on). Answers repeated across chapters count once in
  // the game, so this is an upper bound; the server says if it falls short.
  const squares = topics.filter((t) => picked.includes(t.id)).reduce((n, t) => n + t.cards + (useBank ? t.bank : 0), 0)

  async function create() {
    setBusy(true)
    setError('')
    try {
      const d = await bnGame({ action: 'create_game' })
      const s = { gameId: d.game.id, hostToken: d.host_token, joinCode: d.game.join_code }
      saveSession(s)
      setSession(s)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function start() {
    setBusy(true)
    setError('')
    try {
      await bnGame({ action: 'start_game', game_id: session.gameId, host_token: session.hostToken, course_name: courseName, professor_name: professorName, topic_ids: picked, use_bank: useBank, patterns: random ? ['random', ...patterns] : patterns })
      onStart(session)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  // In order, at least one pattern stays picked; with Random, none picked means any pattern
  const togglePattern = (id) => setPatterns((prev) => (prev.includes(id) ? (prev.length > 1 || random ? prev.filter((x) => x !== id) : prev) : [...prev, id]))
  const toggleRandom = () => {
    setRandom(!random)
    setPatterns(random ? (patterns.length ? patterns : ['line']) : [])
  }
  const removePlayer = (id) => bnGame({ action: 'remove_player', game_id: session.gameId, host_token: session.hostToken, player_id: id }).then(() => setPlayers((p) => p.filter((x) => x.id !== id))).catch((e) => setError(e.message))
  const joinUrl = session ? `${window.location.origin}/join?code=${session.joinCode}` : ''
  const ready = session && picked.length > 0 && squares >= BOARD_CARDS && players.length > 0

  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      {guide && <HowToPlay site="buena" gameId={session?.gameId ?? 'lobby'} name={SITE_NAME} accent="#d6336c" slides={HOW_TO_SLIDES} open onClose={() => { setGuide(false); start() }} />}
      <div className="mx-auto max-w-6xl p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="marquee text-6xl">{SITE_NAME}</h1>
            <p className="mt-2 text-sm font-bold">
              <a href={HUB_URL} className="text-info hover:underline">← All games</a><span className="mx-2 text-muted">·</span>
              <a href="/submit" className="text-info hover:underline">Submit cards</a><span className="mx-2 text-muted">·</span>
              <a href="/review" className="text-info hover:underline">Review queue</a>
            </p>
          </div>
          <div className="flex gap-2">
            {hasGame && <Button variant="outline" onClick={onOpenGame}>Back to the game</Button>}
            {session && <Button variant="outline" onClick={() => window.confirm('Close this game and start over?') && onCloseGame()}>New game</Button>}
          </div>
        </header>
        {error && <p className="mt-4 rounded-2xl bg-bad-soft px-4 py-3 font-bold text-bad">{error}</p>}

        {!session ? (
          <Panel className="mx-auto mt-8 max-w-md text-center">
            <p className="text-muted">Create the game to get a join code. Students join on their phones while you pick the chapters.</p>
            <Button className="mt-4" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create the game'}</Button>
          </Panel>
        ) : (
          <div className="mt-6 grid gap-5 lg:grid-cols-[20rem_1fr]">
            <div className="space-y-5">
              <Panel className="text-center">
                <Label>Join code</Label>
                <p className="mt-1 font-display text-5xl tracking-widest text-accent">{session.joinCode}</p>
                <div className="mx-auto mt-3 w-fit rounded-2xl bg-white p-3"><QRCodeSVG value={joinUrl} size={180} title={`Join code ${session.joinCode}`} /></div>
                <p className="mt-2 text-sm text-muted">Scan to join, or go to {window.location.host}/join</p>
              </Panel>
              <Panel>
                <Label>Players ({players.length})</Label>
                {players.length === 0 ? <p className="mt-2 text-sm text-muted">Waiting for students to join…</p> : (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {players.map((p) => (
                      <li key={p.id} className="flex items-center gap-1 rounded-full bg-panel px-3 py-1 text-sm font-semibold">
                        {p.display_name}
                        <button type="button" onClick={() => removePlayer(p.id)} className="text-muted hover:text-bad" aria-label={`Remove ${p.display_name}`}>✕</button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-muted">Everyone plays on their own board. Students can join mid-game too; they get a board right away.</p>
              </Panel>
            </div>

            <div className="space-y-5">
              <Panel>
                <h2 className="font-display text-2xl text-accent">The chapters</h2>
                {catalogError && (
                  <p className="mt-2 text-bad">Couldn&apos;t load the chapters ({catalogError}). <button type="button" className="font-bold underline" onClick={() => { setCatalogError(''); setCatalogTry((n) => n + 1) }}>Try again</button></p>
                )}
                {!catalog && !catalogError && <p className="mt-2 text-muted">Loading the chapters…</p>}
                {catalog && (
                  <div className="mt-3 space-y-3">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select value={subjectName} onChange={(e) => { setSubjectName(e.target.value); setCourseName(''); setProfessorName(''); setPicked([]) }} className="rounded-2xl border-2 border-line bg-panel px-3 py-2 font-semibold" aria-label="Subject">
                        <option value="">Choose a subject…</option>
                        {[...new Set(catalog.map((c) => c.subject_name))].map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <select value={courseName} disabled={!subjectName} onChange={(e) => { setCourseName(e.target.value); setProfessorName(''); setPicked([]) }} className="rounded-2xl border-2 border-line bg-panel px-3 py-2 font-semibold disabled:opacity-50" aria-label="Course">
                        <option value="">Choose a course…</option>
                        {catalog.filter((c) => c.subject_name === subjectName).map((c) => <option key={c.course_name} value={c.course_name}>{c.course_name}</option>)}
                      </select>
                      <select value={professorName} onChange={(e) => { setProfessorName(e.target.value); setPicked([]) }} disabled={!course} className="rounded-2xl border-2 border-line bg-panel px-3 py-2 font-semibold disabled:opacity-50" aria-label="Professor">
                        <option value="">Choose a professor…</option>
                        {course?.professors.map((p) => <option key={p.professor_name} value={p.professor_name}>{p.professor_name}</option>)}
                      </select>
                    </div>
                    {topics.length > 0 && (
                      <>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted">Pick the chapters the board can use:</span>
                          <button type="button" className="font-bold text-info" onClick={() => setPicked(picked.length === topics.length ? [] : topics.map((t) => t.id))}>{picked.length === topics.length ? 'Clear' : 'All'}</button>
                        </div>
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {topics.map((t) => {
                            const on = picked.includes(t.id)
                            const count = t.cards + (useBank ? t.bank : 0)
                            return (
                              <li key={t.id}>
                                <button type="button" onClick={() => setPicked(on ? picked.filter((x) => x !== t.id) : [...picked, t.id])} className={`w-full ${chip(on)}`} aria-pressed={on}>
                                  <span className="block">{t.topic_name}</span>
                                  <span className="block text-xs font-normal text-muted">{count} square{count === 1 ? '' : 's'}{t.cards ? ` · ${t.cards} card${t.cards === 1 ? '' : 's'}` : ''}</span>
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      </>
                    )}
                    <label className="flex items-start gap-3 rounded-2xl border-2 border-line bg-panel p-3 text-sm">
                      <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--color-accent)]" checked={useBank} onChange={(e) => setUseBank(e.target.checked)} />
                      <span><b>Use the question bank&apos;s short answers too</b><br /><span className="text-muted">Multiple-choice questions whose answer stands on its own (a term or a number) become squares, with the question as the clue.</span></span>
                    </label>
                    {picked.length > 0 && (
                      <p className={`text-sm font-bold ${squares >= BOARD_CARDS ? 'text-ok' : 'text-bad'}`}>
                        {squares >= BOARD_CARDS ? `About ${squares} squares to deal from.` : `${squares} squares: a board needs ${BOARD_CARDS}. Pick more chapters${useBank ? '' : ' or use the bank'}, or add cards.`}
                      </p>
                    )}
                  </div>
                )}
              </Panel>

              <Panel>
                <h2 className="font-display text-2xl text-accent">Patterns</h2>
                <p className="mt-1 text-sm text-muted">
                  {random
                    ? patterns.length >= 2 ? `Each round draws one of your ${patterns.length} picked patterns at random, never the same one twice in a row.` : 'Each round draws any of the patterns at random, never the same one twice in a row. Pick two or more to draw only from those.'
                    : 'Each round uses the next pattern you picked, in order (then it starts over). Any line is the classic.'}
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <button type="button" onClick={toggleRandom} className={`flex items-center gap-3 ${chip(random)}`} aria-pressed={random}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center text-3xl" aria-hidden="true">🎲</span>
                    <span><span className="block">Random</span><span className="block text-xs font-normal text-muted">A surprise pattern every round</span></span>
                  </button>
                  {PATTERNS.map((p) => {
                    const at = random ? (patterns.includes(p.id) ? -2 : -1) : patterns.indexOf(p.id)
                    return (
                      <button key={p.id} type="button" onClick={() => togglePattern(p.id)} className={`flex items-center gap-3 ${chip(at !== -1)}`} aria-pressed={at !== -1}>
                        <PatternPicture cells={p.show} className="h-10 w-10 shrink-0" />
                        <span><span className="block">{at >= 0 ? `${at + 1}. ` : at === -2 ? '🎲 ' : ''}{p.name}</span><span className="block text-xs font-normal text-muted">{p.what}</span></span>
                      </button>
                    )
                  })}
                </div>
              </Panel>

              <Button className="w-full text-2xl" disabled={busy || !ready} onClick={() => (!howToSkipped() ? setGuide(true) : start())}>
                {busy ? 'Dealing the boards…' : !picked.length ? 'Pick the chapters' : squares < BOARD_CARDS ? 'Not enough squares yet' : players.length === 0 ? 'Waiting for students' : '🫘 Deal the boards'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

// The leader turned the how-to guide off on this computer ("Don't show this again")
function howToSkipped() {
  try {
    return Boolean(localStorage.getItem('pltlHowToSkip:buena'))
  } catch {
    return false
  }
}

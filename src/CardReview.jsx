import { useCallback, useEffect, useState } from 'react'
import { bnReview } from './api'
import { supabase } from './supabase'
import ReviewSignIn from './ReviewSignIn'
import { uploadQuestionImage } from './questions/images'
import MathText from './MathText'
import { FREE } from './config'
import { Button, Label, Panel, PapelPicado, Square } from './ui'

const input = 'w-full rounded-2xl border-2 border-line bg-panel px-3 py-2 outline-none focus:border-accent'
const select = 'w-full rounded-xl border-2 border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-50'
const REASONS = { wrong_answer: "The clue doesn't match the answer", unclear: 'Unclear or has two answers', typo: 'Typo', other: 'Something else' }
const BOARD_CARDS = 24
const small = '!px-4 !py-1.5 !text-base'
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// Reviewers: the queue of cards leaders submitted (by chapter and leader), how full each chapter's board is, and
// the card bank, where the question bank's answers can also be kept out of ¡Buena! (or any other game)
export default function CardReview() {
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setChecking(false) })
    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => listener.subscription.unsubscribe()
  }, [])
  if (checking) return <main className="flex min-h-dvh items-center justify-center"><p className="font-display text-xl text-muted">Checking access…</p></main>
  return session ? <Reviewer key={session.user.id} session={session} /> : <ReviewSignIn />
}

function Reviewer({ session }) {
  const [me, setMe] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('queue')
  useEffect(() => { bnReview({ action: 'whoami' }).then(setMe).catch((e) => setError(e.message)) }, [])
  const signOut = () => supabase.auth.signOut()

  if (error && !me) {
    return (
      <main className="flex min-h-dvh flex-col"><PapelPicado />
        <div className="flex flex-1 items-center justify-center p-4">
          <Panel className="max-w-md text-center"><p className="text-4xl">🔒</p><p className="mt-2">{error}</p><p className="mt-1 text-sm text-muted">Signed in as {session.user.email}</p>
            <button type="button" onClick={signOut} className="mt-4 font-bold text-info">Sign out</button></Panel>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <a href="/" className="text-sm font-bold text-info hover:underline">← Back to the game</a>
            <h1 className="marquee text-5xl">Card Review</h1>
          </div>
          <p className="text-sm">{me?.email ?? '…'} · <button type="button" onClick={signOut} className="font-bold text-info">Sign out</button></p>
        </header>
        <div className="flex flex-wrap gap-2">
          {[['queue', 'Review Queue'], ['bank', 'Card Bank']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)}
              className={`rounded-2xl px-4 py-2 font-display ${tab === id ? 'bg-accent text-white' : 'border-2 border-line bg-card hover:bg-hover'}`}>{label}</button>
          ))}
        </div>
        {!me ? <p className="text-muted">Loading…</p> : tab === 'queue' ? <ReviewQueue /> : <CardBank />}
      </div>
    </main>
  )
}

// Run a review action, then reload; shows what happened
function useActions(reload) {
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const act = useCallback(async (payload) => {
    setMessage('')
    setError('')
    try {
      const d = await bnReview(payload)
      setMessage(d.message ?? 'Done.')
      await reload()
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }, [reload])
  const notes = (
    <>
      {message && <p className="rounded-2xl bg-ok-soft px-4 py-2 font-semibold text-ok">{message}</p>}
      {error && <p className="rounded-2xl bg-bad-soft px-4 py-2 font-semibold text-bad">{error}</p>}
    </>
  )
  return { act, notes }
}

// ---- Review Queue: flagged cards, board completeness, then the waiting cards by chapter and leader ----
function ReviewQueue() {
  const [pending, setPending] = useState(null)
  const [flagged, setFlagged] = useState([])
  const [places, setPlaces] = useState([])
  const [boardsKey, setBoardsKey] = useState(0)
  const [loadError, setLoadError] = useState('')
  const load = useCallback(() => Promise.all([bnReview({ action: 'list', status: 'pending' }), bnReview({ action: 'list', status: 'flagged' })])
    .then(([p, f]) => {
      setPending(p.cards)
      setFlagged(f.cards)
      setPlaces(p.courses ?? [])
      setBoardsKey((n) => n + 1)
    })
    .catch((e) => setLoadError(e.message)), [])
  useEffect(() => { load() }, [load])
  const { act, notes } = useActions(load)

  if (loadError) return <p className="font-bold text-bad">{loadError}</p>
  if (!pending) return <p className="text-muted">Loading the queue…</p>

  // Chapter, then each leader's submission
  const groups = []
  for (const card of pending) {
    const key = `${card.course_name} › ${card.professor_name} › ${card.topic_name}`
    let group = groups.find((g) => g.key === key)
    if (!group) groups.push((group = { key, subs: [] }))
    const leader = card.submitter_name || 'Someone'
    let sub = group.subs.find((s) => s.leader === leader)
    if (!sub) group.subs.push((sub = { leader, cards: [], at: card.submitted_at }))
    sub.cards.push(card)
  }

  return (
    <div className="space-y-4">
      {notes}
      {flagged.length > 0 && (
        <details open className="group/flag paper rounded-3xl border-bad">
          <summary className="list-none [&::-webkit-details-marker]:hidden flex cursor-pointer select-none flex-wrap items-baseline justify-between gap-2 px-5 py-3">
            <span className="font-display text-lg text-bad"><span className="mr-1 inline-block transition group-open/flag:rotate-90">▸</span>🚩 Flagged from a game</span>
            <span className="text-sm text-muted">{plural(flagged.length, 'card')}</span>
          </summary>
          <div className="space-y-3 px-4 pb-4">
            <p className="text-sm text-muted">A leader flagged these after a round. Fix the card, then clear the flag. (A flagged square that came from the question bank goes to the bank&apos;s flagged questions on Jeopardy&apos;s, Monopoly&apos;s or Head to Head&apos;s review page.)</p>
            {flagged.map((c) => <CardRow key={c.id} card={c} places={places} act={act} />)}
          </div>
        </details>
      )}

      <BoardCompleteness key={boardsKey} />

      {groups.length === 0 ? (
        <Panel className="text-center"><p className="text-4xl">✅</p><p className="mt-1">No cards waiting for review.</p></Panel>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">{plural(pending.length, 'card')} waiting in {plural(groups.length, 'chapter')}. Open a chapter, then a leader&apos;s cards, to review them.</p>
          {groups.map((g) => (
            <details key={g.key} className="group/ch paper rounded-3xl">
              <summary className="list-none [&::-webkit-details-marker]:hidden flex cursor-pointer select-none flex-wrap items-baseline justify-between gap-2 px-5 py-3">
                <span className="font-display text-lg text-accent"><span className="mr-1 inline-block transition group-open/ch:rotate-90">▸</span>{g.key}</span>
                <span className="text-sm text-muted">{g.subs.reduce((n, s) => n + s.cards.length, 0)} waiting · from {g.subs.map((s) => s.leader).join(', ')}</span>
              </summary>
              <div className="space-y-3 px-4 pb-4">
                {g.subs.map((s) => (
                  <details key={s.leader} className="group/sub rounded-2xl border-2 border-line bg-white/60">
                    <summary className="list-none [&::-webkit-details-marker]:hidden flex cursor-pointer select-none flex-wrap items-baseline justify-between gap-2 px-4 py-2 text-sm">
                      <span><span className="mr-1 inline-block transition group-open/sub:rotate-90">▸</span>Waiting from <b>{s.leader}</b></span>
                      <span className="text-muted">{plural(s.cards.length, 'card')}{s.at ? ` · ${new Date(s.at).toLocaleDateString()}` : ''}</span>
                    </summary>
                    <div className="space-y-3 px-3 pb-3">
                      {s.cards.length > 1 && (
                        <Button variant="teal" className={small} onClick={() => window.confirm(`Approve all ${s.cards.length} of ${s.leader}'s cards?`) && act({ action: 'set_status', status: 'approved', ids: s.cards.map((c) => c.id) })}>
                          Approve all {s.cards.length}
                        </Button>
                      )}
                      {s.cards.map((c) => <CardRow key={c.id} card={c} places={places} act={act} />)}
                    </div>
                  </details>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}

// One card: its square, chapter, clues and the reviewer's buttons (or the editor)
function CardRow({ card: c, places, act }) {
  const [editing, setEditing] = useState(false)
  return (
    <Panel className="!p-4">
      {editing ? <Editor card={c} places={places} onSave={async (p) => (await act({ action: 'save', id: c.id, ...p })) && setEditing(false)} onCancel={() => setEditing(false)} /> : (
        <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
          <div className="w-24"><Square index={1} square={{ face: c.face_text, image: c.image_path }} size="big" /></div>
          <div className="min-w-0">
            <p className="text-xs text-muted">{c.course_name} › {c.professor_name} › {c.topic_name}</p>
            <p className="font-display text-xl text-teal">{c.face_text}{c.image_path && <span className="ml-2 text-xs font-normal text-muted">(picture card)</span>}</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">{c.clues.map((x, i) => <li key={i}><MathText text={x} /></li>)}</ol>
            <p className="mt-1 text-xs text-muted">From {c.submitter_name ?? 'someone'}{c.submitter_note ? ` · "${c.submitter_note}"` : ''}{c.reviewed_by ? ` · reviewed by ${c.reviewed_by}` : ''}</p>
            {c.flag && <p className="mt-2 rounded-xl bg-bad-soft px-3 py-2 text-sm"><b className="text-bad">🚩 {REASONS[c.flag.reason] ?? c.flag.reason}</b> · {c.flag.note} <span className="text-muted">({c.flag.by ?? 'a leader'})</span></p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {c.status !== 'approved' && <Button variant="teal" className={small} onClick={() => act({ action: 'set_status', status: 'approved', ids: [c.id] })}>Approve</Button>}
              {c.status !== 'rejected' && <Button variant="outline" className={small} onClick={() => act({ action: 'set_status', status: 'rejected', ids: [c.id] })}>Reject</Button>}
              {c.status !== 'pending' && <Button variant="outline" className={small} onClick={() => act({ action: 'set_status', status: 'pending', ids: [c.id] })}>Back to the queue</Button>}
              <Button variant="outline" className={small} onClick={() => setEditing(true)}>Edit</Button>
              {c.flag && <Button variant="outline" className={small} onClick={() => act({ action: 'clear_flag', id: c.id })}>Clear the flag</Button>}
              <button type="button" className="ml-auto text-sm font-bold text-bad" onClick={() => window.confirm(`Delete "${c.face_text}" for good?`) && act({ action: 'delete', id: c.id })}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}

// ---- Board completeness: every chapter's squares drawn as a board ----
function BoardCompleteness() {
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ subject: '', course: '', professor: '', status: 'all', search: '' })
  const [open, setOpen] = useState(null) // the chapter whose squares are showing
  useEffect(() => { bnReview({ action: 'boards' }).then((d) => setCourses(d.courses)).catch((e) => setError(e.message)) }, [])

  const chapters = (courses ?? []).flatMap((c) => c.professors.flatMap((p) => p.topics.map((t) => ({ ...t, subject: c.subject_name, course: c.course_name, professor: p.professor_name }))))
  const subjects = [...new Set((courses ?? []).map((c) => c.subject_name))]
  const subjectCourses = (courses ?? []).filter((c) => !filters.subject || c.subject_name === filters.subject)
  const full = chapters.filter((t) => t.squares.length >= BOARD_CARDS).length
  const professors = [...new Set(subjectCourses.filter((c) => !filters.course || c.course_name === filters.course).flatMap((c) => c.professors.map((p) => p.professor_name)))].sort()
  const search = filters.search.trim().toLowerCase()
  const shown = chapters.filter((t) =>
    (!filters.subject || t.subject === filters.subject) && (!filters.course || t.course === filters.course) && (!filters.professor || t.professor === filters.professor) &&
    (filters.status === 'all' || (filters.status === 'full') === (t.squares.length >= BOARD_CARDS)) &&
    (!search || t.topic_name.toLowerCase().includes(search) || t.squares.some((s) => s.face.toLowerCase().includes(search))))
  const groups = []
  for (const t of shown) {
    const key = `${t.course} › ${t.professor}`
    let g = groups.find((x) => x.key === key)
    if (!g) groups.push((g = { key, subject: t.subject, chapters: [] }))
    g.chapters.push(t)
  }

  return (
    <details className="group/bc paper rounded-3xl">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none px-5 py-3 font-display text-lg text-accent">
        <span className="mr-1 inline-block transition group-open/bc:rotate-90">▸</span>
        Board completeness · {courses ? `${full} of ${chapters.length} chapters fill a board on their own` : 'loading…'}
      </summary>
      <div className="space-y-4 px-5 pb-5">
        {error && <p className="font-bold text-bad">{error}</p>}
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <select className={select} aria-label="Subject" value={filters.subject} onChange={(e) => setFilters((f) => ({ ...f, subject: e.target.value, course: '', professor: '' }))}>
            <option value="">All subjects</option>
            {subjects.map((name) => <option key={name}>{name}</option>)}
          </select>
          <select className={select} aria-label="Course" value={filters.course} onChange={(e) => setFilters((f) => ({ ...f, course: e.target.value, professor: '' }))}>
            <option value="">All courses</option>
            {subjectCourses.map((c) => <option key={c.course_name}>{c.course_name}</option>)}
          </select>
          <select className={select} aria-label="Professor" value={filters.professor} onChange={(e) => setFilters((f) => ({ ...f, professor: e.target.value }))}>
            <option value="">All professors</option>
            {professors.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select className={select} aria-label="Board status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="all">All boards</option>
            <option value="short">Boards still short</option>
            <option value="full">Full boards</option>
          </select>
          <input className={select} placeholder="Search chapter or square" aria-label="Search chapters" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
        </div>
        <p className="text-sm text-muted">
          A board needs {BOARD_CARDS} different squares. Each chapter shows its approved cards (gold label) and the question bank&apos;s short answers (teal label),
          each answer once. A game can mix chapters, so a short chapter still plays alongside others. Open a chapter to see every square and keep any bank answer out of ¡Buena!.
        </p>
        {courses && groups.length === 0 && <p className="text-center text-sm text-muted">No chapters match these filters.</p>}
        {groups.map((g, i) => (
          <section key={g.key}>
            {g.subject !== groups[i - 1]?.subject && <h2 className="mb-2 mt-6 border-b-2 border-line pb-1 font-display text-2xl text-accent first:mt-0">{g.subject}</h2>}
            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-teal">{g.key}</h3>
            <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {g.chapters.map((t) => <ChapterBoard key={t.id} chapter={t} open={open === t.id} onOpen={() => setOpen(open === t.id ? null : t.id)} />)}
            </div>
          </section>
        ))}
      </div>
    </details>
  )
}

// A chapter as a little board: its first 24 squares around the free center, dashed gaps for what's missing
function ChapterBoard({ chapter: t, open, onOpen }) {
  const n = t.squares.length
  const cards = t.squares.filter((s) => s.from === 'card').length
  const full = n >= BOARD_CARDS
  return (
    <article className={`rounded-2xl border-2 bg-white/70 p-3 ${full ? 'border-ok' : 'border-line'} ${open ? 'md:col-span-2 xl:col-span-3' : ''}`}>
      <div className="flex items-start gap-3">
        <MiniBoard squares={t.squares} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight">{t.topic_name}</p>
          <p className={`text-sm font-bold ${full ? 'text-ok' : 'text-warn'}`}>{full ? `✓ Full board · ${n} squares` : `${n} of ${BOARD_CARDS} squares`}</p>
          <p className="text-xs text-muted">
            {plural(cards, 'card')} · {n - cards} from the bank{t.pending ? ` · ${t.pending} waiting` : ''}{t.opted_out ? ` · ${t.opted_out} kept out` : ''}
          </p>
          <button type="button" onClick={onOpen} className="mt-2 text-sm font-bold text-info hover:underline">{open ? 'Hide the squares' : 'See the squares'}</button>
        </div>
      </div>
      {open && <ChapterSquares topicId={t.id} />}
    </article>
  )
}

const TILE_COLORS = ['#d6336c', '#f2a20c', '#0c9a8d', '#7048e8', '#c92a2a', '#1c7ed6']
function MiniBoard({ squares }) {
  return (
    <div className="grid w-44 shrink-0 grid-cols-5 gap-1" aria-label={`${squares.length} squares`}>
      {Array.from({ length: 25 }, (_, i) => {
        if (i === FREE) return <div key={i} className="flex aspect-square items-center justify-center rounded-md border-2 border-gold bg-[#fffdf7] text-sm text-accent">★</div>
        const s = squares[i < FREE ? i : i - 1]
        if (!s) return <div key={i} className="aspect-square rounded-md border-2 border-dashed border-line" />
        return (
          <div key={i} title={`${s.face} (${s.from === 'card' ? 'card' : 'question bank'})`}
            className="relative flex aspect-square items-center justify-center overflow-hidden rounded-md border-2 bg-[#fffdf7] px-px pb-1.5"
            style={{ borderColor: TILE_COLORS[i % TILE_COLORS.length] }}>
            <span lang="en" className="line-clamp-2 text-center text-[7px] font-bold leading-[1.1] [overflow-wrap:anywhere]">{s.image ? '🖼' : s.face}</span>
            <span className={`absolute inset-x-1 bottom-0.5 h-[3px] rounded-full ${s.from === 'card' ? 'bg-gold' : 'bg-teal'}`} />
          </div>
        )
      })}
    </div>
  )
}

// Every square a chapter can offer: its cards, and the bank's answers grouped by square (with each question's
// "Opt out of" boxes), then the bank questions whose answers can't be squares
function ChapterSquares({ topicId }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => bnReview({ action: 'chapter', topic_id: topicId }).then(setData).catch((e) => setError(e.message)), [topicId])
  useEffect(() => { load() }, [load])
  if (error) return <p className="mt-3 font-bold text-bad">{error}</p>
  if (!data) return <p className="mt-3 text-sm text-muted">Loading the squares…</p>

  const cards = data.cards.filter((c) => c.status !== 'rejected')
  const usable = data.bank.filter((q) => !q.why_not)
  const unusable = data.bank.filter((q) => q.why_not)
  const squares = []
  for (const q of usable) {
    let s = squares.find((x) => x.key === q.key)
    if (!s) squares.push((s = { key: q.key, face: q.answer_text, card: q.same_as_card, questions: [] }))
    s.questions.push(q)
  }

  return (
    <div className="mt-4 space-y-4 border-t-2 border-line pt-3">
      <section>
        <Label>Cards ({cards.length})</Label>
        {cards.length === 0 ? <p className="mt-1 text-sm text-muted">No cards yet. Leaders add them on the Submit page.</p> : (
          <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {cards.map((c, i) => (
              <div key={c.id} title={c.clues.join('\n')}>
                <Square index={i % 6} square={{ face: c.face_text, image: c.image_path }} size="phone" />
                <p className="mt-0.5 text-center text-[10px] text-muted">{c.status === 'pending' ? 'waiting' : 'card'}</p>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <Label>From the question bank ({plural(squares.length, 'square')})</Label>
        <p className="mt-1 text-xs text-muted">Each answer is one square; the caller reads one of its questions as the clue. Opting a question out of a game only takes it out of that game.</p>
        <div className="mt-2 space-y-2">
          {squares.map((s, i) => {
            const allOut = s.questions.every((q) => q.skipped_games.includes('buena'))
            return (
              <div key={s.key} className={`grid gap-3 rounded-2xl border-2 border-line bg-card p-2 sm:grid-cols-[4.5rem_1fr] ${allOut ? 'opacity-60' : ''}`}>
                <div className="w-16 sm:w-[4.5rem]"><Square index={i % 6} square={{ face: s.face }} size="phone" /></div>
                <div className="min-w-0 space-y-2">
                  {s.card && <p className="text-xs font-bold text-warn">A card already makes this square (&ldquo;{s.card}&rdquo;), so these questions are extra clues for it.</p>}
                  {allOut && <p className="text-xs font-bold text-bad">Kept out of ¡Buena!: this square won&apos;t come up.</p>}
                  {s.questions.map((q) => (
                    <div key={q.id} className="text-sm">
                      <MathText text={q.question_text} />
                      <OptOut question={q} games={data.bank_games} onChange={load} />
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>
      {unusable.length > 0 && (
        <details className="rounded-2xl border-2 border-line bg-white/50">
          <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none px-3 py-2 text-sm font-bold text-muted">{plural(unusable.length, 'bank question')} can&apos;t be squares</summary>
          <ul className="space-y-2 px-3 pb-3 text-sm">
            {unusable.map((q) => (
              <li key={q.id}>
                <span className="font-bold">{q.answer_text?.startsWith('img:') ? '(a picture)' : q.answer_text}</span> <span className="text-muted">· {q.why_not}</span>
                <p className="text-xs text-muted"><MathText text={q.question_text} /></p>
                <OptOut question={q} games={data.bank_games} onChange={load} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

// "Opt out of:" one box per game that shares the bank (Jeopardy, Monopoly, Head to Head, ¡Buena!, Imposter)
function OptOut({ question, games, onChange }) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  async function toggle(game) {
    setBusy(game.id)
    setError('')
    try {
      await bnReview({ action: 'set_opt_out', question_id: question.id, game: game.id, out: !question.skipped_games.includes(game.id) })
      await onChange()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }
  return (
    <fieldset className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <legend className="float-left mr-1 font-bold text-muted">Opt out of:</legend>
      {games.map((g) => {
        const out = question.skipped_games.includes(g.id)
        return (
          <label key={g.id} className="inline-flex cursor-pointer items-center gap-1">
            <input type="checkbox" className="accent-accent" checked={out} disabled={busy === g.id} onChange={() => toggle(g)} />
            <span className={out ? 'font-bold text-bad line-through' : ''}>{g.name}</span>
          </label>
        )
      })}
      {error && <span className="font-bold text-bad">{error}</span>}
    </fieldset>
  )
}

// ---- Card Bank: approved and rejected cards by chapter, and that chapter's bank squares ----
function CardBank() {
  const [status, setStatus] = useState('approved')
  const [data, setData] = useState(null)
  const [pick, setPick] = useState({ subject: '', course: '', professor: '', topic: '' })
  const [loadError, setLoadError] = useState('')
  const load = useCallback(() => bnReview({ action: 'list', status }).then(setData).catch((e) => setLoadError(e.message)), [status])
  useEffect(() => { load() }, [load])
  const { act, notes } = useActions(load)
  if (loadError) return <p className="font-bold text-bad">{loadError}</p>

  const places = data?.courses ?? []
  const professors = places.find((c) => c.course_name === pick.course)?.professors ?? []
  const topics = professors.find((p) => p.professor_name === pick.professor)?.topics ?? []
  const topicName = topics.find((t) => t.id === pick.topic)?.topic_name
  const cards = (data?.cards ?? []).filter((c) =>
    (!pick.subject || places.find((p) => p.course_name === c.course_name)?.subject_name === pick.subject) &&
    (!pick.course || c.course_name === pick.course) && (!pick.professor || c.professor_name === pick.professor) && (!pick.topic || c.topic_id === pick.topic))

  return (
    <div className="space-y-4">
      <Panel className="grid gap-2 !p-4 sm:grid-cols-3 lg:grid-cols-5">
        <select className={select} aria-label="Subject" value={pick.subject} onChange={(e) => setPick({ subject: e.target.value, course: '', professor: '', topic: '' })}>
          <option value="">All subjects</option>
          {[...new Set(places.map((c) => c.subject_name))].map((name) => <option key={name}>{name}</option>)}
        </select>
        <select className={select} aria-label="Course" value={pick.course} onChange={(e) => setPick((p) => ({ ...p, course: e.target.value, professor: '', topic: '' }))}>
          <option value="">All courses</option>
          {places.filter((c) => !pick.subject || c.subject_name === pick.subject).map((c) => <option key={c.course_name}>{c.course_name}</option>)}
        </select>
        <select className={select} aria-label="Professor" disabled={!pick.course} value={pick.professor} onChange={(e) => setPick((p) => ({ ...p, professor: e.target.value, topic: '' }))}>
          <option value="">All professors</option>
          {professors.map((p) => <option key={p.professor_name}>{p.professor_name}</option>)}
        </select>
        <select className={select} aria-label="Chapter" disabled={!pick.professor} value={pick.topic} onChange={(e) => setPick((p) => ({ ...p, topic: e.target.value }))}>
          <option value="">All chapters</option>
          {topics.map((t) => <option key={t.id} value={t.id}>{t.topic_name}</option>)}
        </select>
        <select className={select} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="approved">Approved cards (in play)</option>
          <option value="rejected">Rejected cards</option>
        </select>
      </Panel>
      {notes}
      {!data ? <p className="text-muted">Loading…</p> : (
        <>
          <p className="text-sm text-muted">{plural(cards.length, `${status} card`)}{pick.topic ? ` in ${topicName}` : ''}.{!pick.topic && ' Pick a chapter to also see its squares from the question bank.'}</p>
          {cards.map((c) => <CardRow key={c.id} card={c} places={places} act={act} />)}
          {pick.topic && (
            <Panel>
              <p className="font-display text-xl text-accent">{topicName}: every square</p>
              <ChapterSquares key={pick.topic} topicId={pick.topic} />
            </Panel>
          )}
        </>
      )}
    </div>
  )
}

function Editor({ card, places, onSave, onCancel }) {
  const [face, setFace] = useState(card.face_text)
  const [image, setImage] = useState(card.image_path)
  const [clues, setClues] = useState([...card.clues])
  const [topicId, setTopicId] = useState(card.topic_id)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const chapters = places.flatMap((c) => c.professors.flatMap((p) => p.topics.map((t) => ({ id: t.id, label: `${c.course_name} › ${p.professor_name} › ${t.topic_name}` }))))

  async function attach(file) {
    if (!file) return
    setUploading(true)
    try { setImage(await uploadQuestionImage(file)) } catch (e) { setError(e.message) } finally { setUploading(false) }
  }

  return (
    <div className="space-y-3">
      <Label>Edit the card</Label>
      <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
        <div className="w-24 space-y-1">
          <Square index={1} square={{ face, image }} size="big" />
          <label className="block cursor-pointer text-center text-xs font-bold text-info"><input type="file" accept="image/*" className="hidden" onChange={(e) => attach(e.target.files?.[0])} />{uploading ? 'Uploading…' : image ? 'Change picture' : 'Add picture'}</label>
          {image && <button type="button" className="block w-full text-center text-xs font-bold text-bad" onClick={() => setImage(null)}>Make it a word</button>}
        </div>
        <div className="space-y-2">
          <input value={face} onChange={(e) => setFace(e.target.value)} maxLength={40} className={input} aria-label={image ? 'Picture name' : 'Word'} />
          {clues.map((x, i) => (
            <div key={i} className="flex gap-2">
              <input value={x} onChange={(e) => setClues(clues.map((y, j) => (j === i ? e.target.value : y)))} maxLength={300} className={input} aria-label={`Clue ${i + 1}`} />
              {clues.length > 1 && <button type="button" onClick={() => setClues(clues.filter((_, j) => j !== i))} className="px-2 text-muted hover:text-bad" aria-label="Remove clue">✕</button>}
            </div>
          ))}
          {clues.length < 3 && <button type="button" onClick={() => setClues([...clues, ''])} className="text-sm font-bold text-info">+ Another clue</button>}
          <select value={topicId} onChange={(e) => setTopicId(e.target.value)} className={input} aria-label="Chapter">
            {chapters.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>
      {error && <p className="text-sm font-bold text-bad">{error}</p>}
      <div className="flex gap-2">
        <Button variant="teal" className="!px-4 !py-1.5 !text-base" disabled={uploading} onClick={() => onSave({ face_text: face, image_path: image, clues: clues.filter((x) => x.trim()), topic_id: topicId })}>Save</Button>
        <Button variant="outline" className="!px-4 !py-1.5 !text-base" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  )
}

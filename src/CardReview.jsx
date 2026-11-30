import { useCallback, useEffect, useState } from 'react'
import { bnReview } from './api'
import { supabase } from './supabase'
import ReviewSignIn from './ReviewSignIn'
import { uploadQuestionImage } from './questions/images'
import MathText from './MathText'
import { Button, Label, Panel, PapelPicado, Square } from './ui'

const TABS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['flagged', '🚩 Flagged']]
const input = 'w-full rounded-2xl border-2 border-line bg-panel px-3 py-2 outline-none focus:border-accent'
const REASONS = { wrong_answer: "The clue doesn't match the answer", unclear: 'Unclear or has two answers', typo: 'Typo', other: 'Something else' }

// Reviewers: approve, edit or reject the cards leaders submitted, and fix cards flagged from a game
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
  const [tab, setTab] = useState('pending')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(null)

  useEffect(() => { bnReview({ action: 'whoami' }).then(setMe).catch((e) => setError(e.message)) }, [])
  const load = useCallback(() => bnReview({ action: 'list', status: tab }).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message)), [tab])
  useEffect(() => { if (me) load() }, [me, load])

  async function act(payload) {
    setMessage('')
    try {
      const d = await bnReview(payload)
      setMessage(d.message ?? 'Done.')
      setEditing(null)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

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

  const cards = data?.cards ?? []
  const places = data?.courses ?? []
  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <a href="/" className="text-sm font-bold text-info hover:underline">← Back to the game</a>
            <h1 className="marquee text-5xl">Card Review</h1>
          </div>
          <p className="text-sm">{me?.email} · <button type="button" onClick={signOut} className="font-bold text-info">Sign out</button></p>
        </header>
        <div className="flex flex-wrap gap-2">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setTab(id); setEditing(null); setMessage('') }}
              className={`rounded-2xl px-4 py-2 font-display ${tab === id ? 'bg-accent text-white' : 'border-2 border-line bg-card hover:bg-hover'}`}>
              {label} {data?.counts ? `(${data.counts[id] ?? 0})` : ''}
            </button>
          ))}
          {tab === 'pending' && cards.length > 1 && <Button variant="teal" className="ml-auto !py-2 !text-base" onClick={() => window.confirm(`Approve all ${cards.length} waiting cards?`) && act({ action: 'set_status', status: 'approved', ids: cards.map((c) => c.id) })}>Approve all {cards.length}</Button>}
        </div>
        {message && <p className="rounded-2xl bg-ok-soft px-4 py-2 font-semibold text-ok">{message}</p>}
        {error && me && <p className="rounded-2xl bg-bad-soft px-4 py-2 font-semibold text-bad">{error}</p>}
        {!data && <p className="text-muted">Loading…</p>}
        {data && cards.length === 0 && <Panel className="text-center text-muted">Nothing here.</Panel>}
        {cards.map((c) => (
          <Panel key={c.id}>
            {editing === c.id ? <Editor card={c} places={places} onSave={(p) => act({ action: 'save', id: c.id, ...p })} onCancel={() => setEditing(null)} /> : (
              <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
                <div className="w-24"><Square index={1} square={{ face: c.face_text, image: c.image_path }} size="big" /></div>
                <div className="min-w-0">
                  <p className="text-xs text-muted">{c.course_name} › {c.professor_name} › {c.topic_name}</p>
                  <p className="font-display text-xl text-teal">{c.face_text}{c.image_path && <span className="ml-2 text-xs font-normal text-muted">(picture card)</span>}</p>
                  <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">{c.clues.map((x, i) => <li key={i}><MathText text={x} /></li>)}</ol>
                  <p className="mt-1 text-xs text-muted">From {c.submitter_name ?? 'someone'}{c.submitter_note ? ` · "${c.submitter_note}"` : ''}{c.reviewed_by ? ` · reviewed by ${c.reviewed_by}` : ''}</p>
                  {c.flag && <p className="mt-2 rounded-xl bg-bad-soft px-3 py-2 text-sm"><b className="text-bad">🚩 {REASONS[c.flag.reason] ?? c.flag.reason}</b> · {c.flag.note} <span className="text-muted">({c.flag.by ?? 'a leader'})</span></p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.status !== 'approved' && <Button variant="teal" className="!px-4 !py-1.5 !text-base" onClick={() => act({ action: 'set_status', status: 'approved', ids: [c.id] })}>Approve</Button>}
                    {c.status !== 'rejected' && <Button variant="outline" className="!px-4 !py-1.5 !text-base" onClick={() => act({ action: 'set_status', status: 'rejected', ids: [c.id] })}>Reject</Button>}
                    {c.status !== 'pending' && <Button variant="outline" className="!px-4 !py-1.5 !text-base" onClick={() => act({ action: 'set_status', status: 'pending', ids: [c.id] })}>Back to the queue</Button>}
                    <Button variant="outline" className="!px-4 !py-1.5 !text-base" onClick={() => setEditing(c.id)}>Edit</Button>
                    {c.flag && <Button variant="outline" className="!px-4 !py-1.5 !text-base" onClick={() => act({ action: 'clear_flag', id: c.id })}>Clear the flag</Button>}
                    <button type="button" className="ml-auto text-sm font-bold text-bad" onClick={() => window.confirm(`Delete "${c.face_text}" for good?`) && act({ action: 'delete', id: c.id })}>Delete</button>
                  </div>
                </div>
              </div>
            )}
          </Panel>
        ))}
      </div>
    </main>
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

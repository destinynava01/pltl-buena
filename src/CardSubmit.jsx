import { useEffect, useState } from 'react'
import { bnCards } from './api'
import { uploadQuestionImage } from './questions/images'
import { Button, Label, Panel, PapelPicado, Square } from './ui'

const input = 'w-full rounded-2xl border-2 border-line bg-panel px-3 py-2 outline-none focus:border-accent'
const blank = () => ({ kind: 'word', face_text: '', image_path: null, clues: [''], uploading: false })

// Public form: cards for one chapter. A card is what goes on a board square (a word, or a picture with a short name
// that only reviewers see) and the clues the caller can read for it (1 to 3). A PLTL reviewer checks each one.
export default function CardSubmit() {
  const [places, setPlaces] = useState(null)
  const [max, setMax] = useState(30)
  const [subjectName, setSubjectName] = useState('')
  const [courseName, setCourseName] = useState('')
  const [professorName, setProfessorName] = useState('')
  const [topicId, setTopicId] = useState('')
  const [cards, setCards] = useState([blank()])
  const [submitter, setSubmitter] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    bnCards({ action: 'places' }).then((d) => { setPlaces(d.courses); setMax(d.max_cards) }).catch((e) => setError(e.message))
  }, [])

  const course = places?.find((c) => c.course_name === courseName)
  const professor = course?.professors.find((p) => p.professor_name === professorName)
  const topic = professor?.topics.find((t) => t.id === topicId)
  const update = (i, changes) => setCards((list) => list.map((c, k) => (k === i ? { ...c, ...changes } : c)))

  async function attach(i, file) {
    if (!file) return
    update(i, { uploading: true })
    setError('')
    try {
      update(i, { image_path: await uploadQuestionImage(file), uploading: false })
    } catch (e) {
      update(i, { uploading: false })
      setError(`Card ${i + 1}: ${e.message}`)
    }
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const d = await bnCards({
        action: 'submit', topic_id: topicId, submitter_name: submitter, submitter_note: note,
        cards: cards.map((c) => ({ face_text: c.face_text, image_path: c.kind === 'picture' ? c.image_path : null, clues: c.clues })),
      })
      setDone(d)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <main className="flex min-h-dvh flex-col"><PapelPicado />
        <div className="flex flex-1 items-center justify-center p-4">
          <Panel className="max-w-md text-center">
            <p className="marquee text-5xl">¡Gracias!</p>
            <p className="mt-3">{done.submitted === 1 ? 'Your card was' : `Your ${done.submitted} cards were`} sent to the PLTL reviewers. Approved cards go into the deck for that chapter.</p>
            {done.skipped?.length > 0 && <p className="mt-2 text-sm text-muted">Skipped (the chapter already has them): {done.skipped.join(', ')}</p>}
            <Button className="mt-5" onClick={() => { setDone(null); setCards([blank()]) }}>Add more cards</Button>
            <a href="/" className="mt-3 block text-sm font-bold text-info">← Back to the game</a>
          </Panel>
        </div>
      </main>
    )
  }

  const ready = topicId && submitter.trim() && cards.every((c) => c.face_text.trim() && c.clues[0]?.trim() && (c.kind === 'word' || c.image_path)) && !cards.some((c) => c.uploading)

  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      <form onSubmit={submit} className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
        <a href="/" className="text-sm font-bold text-info hover:underline">← Back to the game</a>
        <header className="text-center">
          <h1 className="marquee text-5xl">Submit Cards</h1>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.3em] text-muted">PLTL ¡Buena!</p>
          <p className="mt-2 text-muted">A card is one board square, a <b>word</b> or a <b>picture</b>, plus the clue the caller reads for it. Students hear the clue and look for the answer on their boards. Up to {max} cards per chapter at a time; a reviewer checks each one.</p>
        </header>

        <Panel>
          <Label>Where it goes</Label>
          {!places && !error && <p className="mt-2 text-muted">Loading the chapters…</p>}
          {places && (
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <select value={subjectName} onChange={(e) => { setSubjectName(e.target.value); setCourseName(''); setProfessorName(''); setTopicId('') }} className={input} aria-label="Subject">
                <option value="">Subject…</option>
                {[...new Set(places.map((c) => c.subject_name))].map((name) => <option key={name}>{name}</option>)}
              </select>
              <select value={courseName} disabled={!subjectName} onChange={(e) => { setCourseName(e.target.value); setProfessorName(''); setTopicId('') }} className={`${input} disabled:opacity-50`} aria-label="Course">
                <option value="">Course…</option>
                {places.filter((c) => c.subject_name === subjectName).map((c) => <option key={c.course_name}>{c.course_name}</option>)}
              </select>
              <select value={professorName} onChange={(e) => { setProfessorName(e.target.value); setTopicId('') }} disabled={!course} className={`${input} disabled:opacity-50`} aria-label="Professor">
                <option value="">Professor…</option>
                {course?.professors.map((p) => <option key={p.professor_name}>{p.professor_name}</option>)}
              </select>
              <select value={topicId} onChange={(e) => setTopicId(e.target.value)} disabled={!professor} className={`${input} disabled:opacity-50`} aria-label="Chapter">
                <option value="">Chapter…</option>
                {professor?.topics.map((t) => <option key={t.id} value={t.id}>{t.topic_name}</option>)}
              </select>
            </div>
          )}
          {topic && <p className="mt-2 text-sm text-muted">This chapter has {topic.approved} approved card{topic.approved === 1 ? '' : 's'}{topic.pending ? ` and ${topic.pending} waiting for review` : ''}.</p>}
        </Panel>

        {cards.map((c, i) => (
          <Panel key={i}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl text-accent">Card {i + 1}</h2>
              <div className="flex items-center gap-3">
                <div className="flex rounded-2xl border-2 border-line bg-panel p-1 text-sm font-bold">
                  {[['word', 'Word'], ['picture', 'Picture']].map(([k, label]) => (
                    <button key={k} type="button" onClick={() => update(i, { kind: k })} className={`rounded-xl px-3 py-1 ${c.kind === k ? 'bg-accent text-white' : ''}`}>{label}</button>
                  ))}
                </div>
                {cards.length > 1 && <button type="button" onClick={() => setCards(cards.filter((_, k) => k !== i))} className="text-sm font-bold text-bad">Remove</button>}
              </div>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-[7rem_1fr]">
              <div className="w-28"><Square index={i + 1} square={{ face: c.face_text || (c.kind === 'word' ? 'Your word' : ''), image: c.kind === 'picture' ? c.image_path : null }} size="big" /></div>
              <div className="space-y-2">
                {c.kind === 'picture' && (
                  <label className={`flex cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-line px-3 py-2 text-sm text-muted hover:bg-hover ${c.uploading ? 'pointer-events-none opacity-60' : ''}`}>
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { attach(i, e.target.files?.[0]); e.target.value = '' }} />
                    {c.uploading ? 'Uploading…' : c.image_path ? '🖼️ Change the picture' : '🖼️ Add the picture'}
                  </label>
                )}
                <label className="block text-sm font-bold">{c.kind === 'word' ? 'The word on the square' : 'Its name (only reviewers and the results see it)'}
                  <input value={c.face_text} onChange={(e) => update(i, { face_text: e.target.value })} maxLength={40} placeholder={c.kind === 'word' ? 'e.g. Mitochondria' : 'e.g. Simple squamous epithelium'} className={`mt-1 ${input} font-normal`} />
                </label>
                {c.clues.map((clue, k) => (
                  <label key={k} className="block text-sm font-bold">{k === 0 ? 'The clue the caller reads' : `Another clue (the caller picks one)`}
                    <div className="mt-1 flex gap-2">
                      <input value={clue} onChange={(e) => update(i, { clues: c.clues.map((x, j) => (j === k ? e.target.value : x)) })} maxLength={300}
                        placeholder={k === 0 ? 'e.g. The organelle that makes most of the cell\'s ATP' : 'Another way to ask for it'} className={`${input} font-normal`} />
                      {k > 0 && <button type="button" onClick={() => update(i, { clues: c.clues.filter((_, j) => j !== k) })} className="px-2 text-muted hover:text-bad" aria-label="Remove this clue">✕</button>}
                    </div>
                  </label>
                ))}
                {c.clues.length < 3 && <button type="button" onClick={() => update(i, { clues: [...c.clues, ''] })} className="text-sm font-bold text-info">+ Another clue</button>}
                <p className="text-xs text-muted">Don&apos;t put the answer in the clue. Math goes between dollar signs: $x^2$.</p>
              </div>
            </div>
          </Panel>
        ))}
        {cards.length < max && <Button type="button" variant="outline" className="w-full" onClick={() => setCards([...cards, blank()])}>+ Another card ({cards.length} of {max})</Button>}

        <Panel className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-bold">Your name
            <input value={submitter} onChange={(e) => setSubmitter(e.target.value)} maxLength={80} className={`mt-1 ${input} font-normal`} />
          </label>
          <label className="block text-sm font-bold">Note for reviewers <span className="font-normal text-muted">(optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. From the week 4 lab" className={`mt-1 ${input} font-normal`} />
          </label>
        </Panel>
        {error && <p className="rounded-2xl bg-bad-soft p-3 text-center font-bold text-bad">{error}</p>}
        <Button className="w-full text-2xl" disabled={busy || !ready}>{busy ? 'Sending…' : `Send ${cards.length} card${cards.length === 1 ? '' : 's'} for review`}</Button>
      </form>
    </main>
  )
}

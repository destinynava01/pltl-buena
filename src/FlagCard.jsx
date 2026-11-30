import { useState } from 'react'
import { Button } from './ui'

const REASONS = [
  { id: 'wrong_answer', text: 'The clue doesn\'t match the answer' },
  { id: 'unclear', text: 'The clue is unclear or has two answers' },
  { id: 'typo', text: 'Typo' },
  { id: 'other', text: 'Something else' },
]
const NAME_KEY = 'bnLeaderName'

// "🚩 Flag this card": sends a card to the reviewers. A submitted card is flagged on ¡Buena!'s review page; a question
// from the bank goes to the bank's flagged questions (on Jeopardy's, Monopoly's or Head to Head's review page).
export default function FlagCard({ call, card, onClose }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) ?? '' } catch { return '' } })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')

  async function send() {
    setBusy(true)
    setError('')
    try {
      try { localStorage.setItem(NAME_KEY, name.trim()) } catch { /* storage blocked */ }
      const d = await call({ action: 'flag_card', ref: card.ref, reason, note: note.trim() || `Card ${card.number}: "${card.face}"`, flagged_by: name.trim() })
      setDone(d.message ?? 'Sent.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2d1b12]/60 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="paper w-full max-w-md rounded-3xl p-6">
        <h2 className="font-display text-2xl text-accent">🚩 Flag this card</h2>
        <p className="mt-1 text-sm"><b>{card.face}</b> · {card.clue}</p>
        {done ? (
          <>
            <p className="mt-4 rounded-2xl bg-ok-soft px-3 py-2 font-semibold text-ok">{done} {card.ref.startsWith('question:') ? 'It goes to the question bank\'s flagged questions.' : 'It shows on ¡Buena!\'s review page.'}</p>
            <Button className="mt-4 w-full" onClick={onClose}>Close</Button>
          </>
        ) : (
          <>
            <div className="mt-3 grid gap-2">
              {REASONS.map((r) => (
                <button key={r.id} type="button" onClick={() => setReason(r.id)} className={`rounded-2xl border-2 px-3 py-2 text-left text-sm font-semibold ${reason === r.id ? 'border-accent bg-accent-soft' : 'border-line bg-panel hover:bg-hover'}`}>{r.text}</button>
              ))}
            </div>
            <label className="mt-3 block text-sm font-bold">What should a reviewer fix? <span className="font-normal text-muted">(optional)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1 w-full rounded-2xl border-2 border-line bg-panel px-3 py-2 font-normal" />
            </label>
            <label className="mt-2 block text-sm font-bold">Your name
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-2xl border-2 border-line bg-panel px-3 py-2 font-normal" />
            </label>
            {error && <p className="mt-2 text-sm font-bold text-bad">{error}</p>}
            <div className="mt-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button className="flex-1" disabled={busy || !reason || !name.trim()} onClick={send}>{busy ? 'Sending…' : 'Send'}</Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

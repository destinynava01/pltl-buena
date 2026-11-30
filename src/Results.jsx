import { useEffect, useState } from 'react'
import MathText from './MathText'
import { downloadResults } from './gameResults'
import { Button, Label, Panel, PapelPicado } from './ui'

// The end of the game: who won the most rounds, every round's pattern and winner, and every card called (with its
// answer), plus an Excel download
export default function Results({ call, onNewGame }) {
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)

  useEffect(() => {
    call({ action: 'report' }).then(setReport).catch((e) => setError(e.message))
  }, [call])

  if (!report) return <main className="flex min-h-dvh items-center justify-center"><p className="font-display text-2xl text-muted">{error || 'Counting the beans…'}</p></main>
  const top = report.standings.filter((s) => s.wins > 0)
  const medal = ['🥇', '🥈', '🥉']

  return (
    <main className="min-h-dvh text-ink">
      <PapelPicado />
      <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="marquee text-6xl">¡Gracias!</h1>
            <p className="mt-1 text-muted">{report.game.course_name} · {report.rounds.length} round{report.rounds.length === 1 ? '' : 's'}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="teal" onClick={() => downloadResults(report)}>⬇️ Excel</Button>
            <Button variant="outline" onClick={onNewGame}>New game</Button>
          </div>
        </header>

        <Panel>
          <Label>Most rounds won</Label>
          {top.length === 0 ? <p className="mt-2 text-muted">Nobody called ¡Buena! this time.</p> : (
            <ol className="mt-2 grid gap-2 sm:grid-cols-3">
              {top.slice(0, 9).map((s, i) => (
                <li key={s.name} className="flex items-center justify-between rounded-2xl bg-panel px-4 py-2 font-display text-xl">
                  <span>{medal[i] ?? `${i + 1}.`} {s.name}</span><span className="text-accent">{s.wins}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel>
          <Label>Rounds</Label>
          <ul className="mt-2 space-y-2">
            {report.rounds.map((r) => (
              <li key={r.round} className="rounded-2xl bg-panel p-3">
                <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(open === r.round ? null : r.round)} aria-expanded={open === r.round}>
                  <span className="font-display text-lg">Round {r.round} · {r.pattern}</span>
                  <span className="text-sm">{r.winner ? <>🏆 <b>{r.winner}</b></> : 'No winner'} · {r.called.length} cards {open === r.round ? '▾' : '▸'}</span>
                </button>
                {open === r.round && (
                  <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {r.called.map((c) => (
                      <li key={c.number} className="rounded-xl bg-card px-3 py-2 text-sm">
                        <b className="text-teal">{c.face}</b> · <MathText text={c.clue} />
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </main>
  )
}

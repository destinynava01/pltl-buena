import { useEffect, useState } from 'react'
import { bnGame } from './api'
import Caller from './Caller'
import Lobby from './Lobby'
import StudentJoin from './StudentJoin'
import CardSubmit from './CardSubmit'
import CardReview from './CardReview'
import { HUB_URL, SITE_NAME, SITE_TAGLINE } from './config'
import { BoxArt } from './howToSlides'
import { readSession, saveSession } from './session'
import { isConfigured } from './supabase'
import { Button, CenterCard, PapelPicado } from './ui'

// Routes:
//   /        leader: landing -> lobby -> the caller (the projector) -> results
//   /join    student phone: join, get a board each round, drop beans, shout ¡Buena!
//   /submit  public form: cards (a word or a picture, with clues), filed under a chapter
//   /review  reviewers (same sign-in and reviewer list as the other sites): approve, edit, reject cards
// Squares come from ¡Buena!'s own cards and (a lobby switch) the short answers of the shared question bank.
function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (!isConfigured) return <NotConfigured />
  if (path === '/join') return <StudentJoin />
  if (path === '/submit') return <CardSubmit />
  if (path === '/review') return <CardReview />
  return <LeaderApp />
}

function LeaderApp() {
  const [saved] = useState(readSession) // a game this tab was running before the page loaded
  const [screen, setScreen] = useState(saved ? 'restoring' : 'landing') // restoring | landing | lobby | caller
  const [session, setSession] = useState(null) // { gameId, hostToken, joinCode } once the game has started
  const [resume, setResume] = useState(null) // { session } to rebuild the lobby
  const [lobbyNumber, setLobbyNumber] = useState(0)

  // After a refresh: ask the server for the game and put the leader back where they were
  useEffect(() => {
    if (!saved) return
    bnGame({ action: 'get_state', game_id: saved.gameId, host_token: saved.hostToken })
      .then((data) => {
        const restored = { ...saved, joinCode: data.game.join_code }
        setResume({ session: restored })
        if (data.game.status !== 'setup') {
          setSession(restored)
          setScreen('caller')
        } else {
          setScreen('lobby')
        }
      })
      .catch(() => {
        saveSession(null)
        setScreen('landing')
      })
  }, [saved])

  // Close the game: students' phones go back to the join page, and the leader starts fresh
  async function closeGame() {
    const current = session ?? resume?.session ?? readSession()
    if (current) {
      try {
        await bnGame({ action: 'close_game', game_id: current.gameId, host_token: current.hostToken })
      } catch {
        // Already gone
      }
    }
    saveSession(null)
    setSession(null)
    setResume(null)
    setLobbyNumber((n) => n + 1)
    setScreen('lobby')
  }

  if (screen === 'restoring') {
    return <CenterCard title={SITE_NAME}><p className="mt-4 text-muted">Restoring your game…</p></CenterCard>
  }

  if (screen === 'landing') {
    return (
      <main className="flex min-h-dvh flex-col text-ink">
        <PapelPicado />
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-xl text-center">
            <h1 className="marquee text-8xl">{SITE_NAME}</h1>
            <p className="mt-3 font-display text-xl text-teal">{SITE_TAGLINE}</p>
            <div className="mt-6"><BoxArt /></div>
            <div className="paper mx-auto mt-8 rounded-3xl p-6">
              <p className="text-muted">
                A call-and-mark board game for any course. Every phone gets its own board of answers, words and pictures.
                The caller turns over one card at a time and reads its clue; students drop a bean on the answer. Complete
                the pattern and shout ¡Buena! Every bean is checked, so only mark what you know.
              </p>
              <Button className="mt-6" onClick={() => setScreen('lobby')}>🫘 Open the lobby</Button>
              <a href={HUB_URL} className="mt-4 block text-sm font-bold text-info hover:underline">← All games</a>
            </div>
          </div>
        </div>
      </main>
    )
  }

  // The lobby stays mounted (just hidden) so going back and forth keeps its state
  return (
    <>
      <div hidden={screen !== 'lobby'}>
        <Lobby
          key={lobbyNumber}
          resume={resume}
          hasGame={!!session}
          onOpenGame={() => setScreen('caller')}
          onCloseGame={closeGame}
          onStart={(started) => { setSession(started); setScreen('caller') }}
        />
      </div>
      {session && screen === 'caller' && <Caller session={session} onLobby={() => setScreen('lobby')} onNewGame={closeGame} />}
    </>
  )
}

function NotConfigured() {
  return (
    <CenterCard title="Setup needed">
      <p className="mt-4 text-muted">
        Add your Supabase address and public key to <code>.env.local</code> (see <code>.env.example</code>), then restart.
      </p>
    </CenterCard>
  )
}

export default App

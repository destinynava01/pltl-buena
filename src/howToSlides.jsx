/* eslint-disable react-refresh/only-export-components -- static slide content with small local helpers */
// The "How to play" slides for ¡Buena! (shown before the game starts). The art uses the same pieces as the real
// game: the caller's card, a board with beans, the ¡Buena! button. The first slide's art is the landing picture too.
import { Bean, PatternPicture, Square } from './ui'
import { PATTERNS } from './config'

const WORDS = ['ATP', 'Nucleus', 'Golgi', 'Cilia', 'Axon', 'DNA', 'Neuron', 'Enzyme', 'Lipid', 'Gene', 'Ion', 'Codon',
  null, 'Myelin', 'Cell', 'Mitosis', 'pH', 'Allele', 'Osmosis', 'Tendon', 'RNA', 'Vacuole', 'Keratin', 'Insulin', 'Synapse']
const SAMPLE = WORDS.map((w) => (w ? { face: w, image: null } : null))
const MARKED = new Set([10, 11, 13, 14, 0, 7])

function MiniBoard({ marked = MARKED, className = '' }) {
  return (
    <div className={`grid w-72 grid-cols-5 gap-1 ${className}`}>
      {SAMPLE.map((s, i) => <Square key={i} index={i} square={s} marked={marked.has(i)} size="mini" />)}
    </div>
  )
}

// The landing picture: the caller's card next to a board with beans
export function BoxArt() {
  return (
    <div className="flex items-center justify-center gap-4">
      <div className="cardframe w-36 rotate-[-6deg] rounded-2xl p-3 text-center" style={{ '--frame': '#0c9a8d' }}>
        <p className="font-display text-sm text-muted">Nº 17</p>
        <p className="mt-1 text-sm font-semibold leading-snug">The organelle that makes most of a cell&apos;s ATP</p>
      </div>
      <div className="paper rounded-2xl p-2"><MiniBoard /></div>
    </div>
  )
}

export const SLIDES = [
  {
    title: 'Everyone gets a board',
    text: 'Every phone gets its own 5×5 board of answers from the chapters: words and pictures, with a free square in the middle. No two boards are the same.',
    art: <BoxArt />,
  },
  {
    title: 'Listen to the caller',
    text: 'The projector turns over one card at a time, but shows only its clue (a question), never the answer. If the answer is on your board, tap it to drop a bean on it.',
    art: (
      <div className="cardframe w-72 rounded-3xl p-5 text-center" style={{ '--frame': '#d6336c' }}>
        <p className="font-display text-lg text-muted">Nº 8</p>
        <p className="mt-2 text-xl font-semibold">Where translation happens: mRNA is read and a protein is built</p>
      </div>
    ),
  },
  {
    title: 'Shout ¡Buena!',
    text: 'Complete the round\'s pattern (a line, unless the leader picked a special one) and press ¡Buena! The game checks every bean. A bean on a card that wasn\'t called puts you out for the round, so only mark what you\'re sure of.',
    art: (
      <div className="flex flex-col items-center gap-3">
        <MiniBoard marked={new Set([10, 11, 13, 14])} />
        <span className="rounded-2xl bg-accent px-8 py-2 font-display text-2xl text-white shadow-[0_4px_0_#8f1d47]">¡Buena!</span>
      </div>
    ),
  },
  {
    title: 'Pattern rounds',
    text: 'Some rounds ask for a special pattern, shown before the first card: four corners, the picture frame, an X, a plus, the center square, a postage stamp, an L, or the whole board. On Random, nobody knows the pattern until the round starts. After every round, the projector shows each card that was called with its answer.',
    art: (
      <div className="grid grid-cols-3 gap-3">
        {PATTERNS.slice(1, 7).map((p) => (
          <div key={p.id} className="flex flex-col items-center gap-1 text-xs font-bold">
            <PatternPicture cells={p.show} className="h-14 w-14" />{p.name}
          </div>
        ))}
        <p className="col-span-3 flex items-center justify-center gap-2 text-sm text-muted"><Bean className="h-5 w-6" /> Beans only on cards you&apos;re sure were called</p>
      </div>
    ),
  },
]

// The guide's own look: cream card stock with a rosa mexicano edge
export const SKIN = {
  backdrop: 'bg-[#2d1b12]/70',
  panel: 'rounded-3xl border-2 border-line bg-card text-ink shadow-2xl',
  glow: false,
  label: 'font-display text-sm uppercase tracking-[0.2em] text-accent',
  skip: 'rounded-full border-2 border-line px-3 py-1 text-sm font-bold text-muted hover:bg-hover',
  art: 'rounded-2xl bg-panel',
  step: 'text-sm font-bold text-muted',
  title: 'font-display text-4xl leading-tight text-accent',
  text: 'text-lg leading-relaxed text-ink',
  footer: 'border-t-2 border-line bg-panel',
  check: 'text-sm text-muted',
  back: 'rounded-2xl border-2 border-line bg-card px-4 py-2 font-display text-ink hover:bg-hover',
  next: 'rounded-2xl bg-accent px-5 py-2 font-display text-lg text-white hover:brightness-110',
  dotOff: '#e5c58f',
  launcher: 'rounded-full border-2 border-line bg-card px-4 py-2 font-display text-sm text-accent shadow-lg hover:bg-hover',
}

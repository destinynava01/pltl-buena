// ¡Buena!'s building blocks: the papel picado strip, panels, buttons, the bean, a board square, the caller's card,
// and the little pattern picture.
import MathText from './MathText'
import QuestionImage from './questions/QuestionImage'
import { FREE } from './config'

const FLAGS = ['#d6336c', '#f2a20c', '#0c9a8d', '#7048e8', '#c92a2a', '#1c7ed6']

// Papel picado: a string of cut-paper flags across the top of the page
export function PapelPicado({ className = '' }) {
  return (
    <svg viewBox="0 0 600 46" preserveAspectRatio="none" className={`block h-11 w-full ${className}`} aria-hidden="true">
      <path d="M0 4 Q300 14 600 4" fill="none" stroke="#7a5a45" strokeWidth="1.5" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = i * 50 + 3
        const y = 5 + Math.sin((i / 11) * Math.PI) * 5
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 0 H44 V30 L38 36 L32 30 L26 36 L20 30 L14 36 L8 30 L2 36 L0 34 Z" fill={FLAGS[i % FLAGS.length]} opacity="0.92" />
            <circle cx="22" cy="12" r="5" fill="#fffaf0" opacity="0.85" />
            <path d="M8 22 h6 M30 22 h6 M19 4 l3 3 3-3" stroke="#fffaf0" strokeWidth="2" opacity="0.8" />
          </g>
        )
      })}
    </svg>
  )
}

export function CenterCard({ title, children }) {
  return (
    <main className="flex min-h-dvh flex-col text-ink">
      <PapelPicado />
      <div className="flex flex-1 items-center justify-center p-4">
        <div className="paper w-full max-w-md rounded-3xl p-8 text-center">
          <h1 className="marquee text-5xl">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  )
}

export function Label({ children, className = '' }) {
  return <p className={`text-xs font-bold uppercase tracking-[0.2em] text-muted ${className}`}>{children}</p>
}

const BUTTONS = {
  primary: 'bg-accent text-on-accent shadow-[0_4px_0_#8f1d47] hover:brightness-110',
  gold: 'bg-gold text-ink shadow-[0_4px_0_#9a6400] hover:brightness-110',
  teal: 'bg-teal text-white shadow-[0_4px_0_#065f57] hover:brightness-110',
  outline: 'border-2 border-line bg-card text-ink hover:bg-hover',
}
export function Button({ variant = 'primary', className = '', ...props }) {
  return (
    <button
      className={`rounded-2xl px-6 py-3 font-display text-lg transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 ${BUTTONS[variant]} ${className}`}
      {...props}
    />
  )
}

export function Panel({ children, className = '' }) {
  return <section className={`paper rounded-3xl p-5 ${className}`}>{children}</section>
}

// A bean, the marker players drop on a square
export function Bean({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 40 30" className={className} aria-hidden="true">
      <ellipse cx="20" cy="15" rx="17" ry="12" fill="#6b3a1e" transform="rotate(-18 20 15)" />
      <path d="M9 17 Q20 8 31 13" fill="none" stroke="#3d1f0e" strokeWidth="2.5" strokeLinecap="round" transform="rotate(-18 20 15)" />
      <ellipse cx="14" cy="10" rx="4" ry="2" fill="#fff" opacity="0.35" transform="rotate(-30 14 10)" />
    </svg>
  )
}

const FRAMES = ['#d6336c', '#f2a20c', '#0c9a8d', '#7048e8', '#c92a2a', '#1c7ed6']

// One square of a board: a little card with a word or a picture, a bean on it when marked
export function Square({ square, index, marked = false, wrong = false, highlight = false, onClick, size = 'phone' }) {
  const frame = FRAMES[index % FRAMES.length]
  if (index === FREE) {
    return (
      <div className="cardframe relative flex aspect-square items-center justify-center rounded-lg" style={{ '--frame': '#f2a20c' }}>
        <span className="text-center font-display leading-none text-accent" style={{ fontSize: size === 'big' ? '1.1rem' : size === 'mini' ? '0.6rem' : '0.8rem' }}>★<br />¡Buena!</span>
      </div>
    )
  }
  const text = square?.face ?? ''
  // Size the word so its longest part fits on one line (long words still break, with a hyphen)
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 1)
  const fit = longest <= 6 && text.length <= 14 ? 0 : longest <= 8 ? 1 : longest <= 11 ? 2 : 3
  const small = { phone: ['text-xs', 'text-[10.5px]', 'text-[9px]', 'text-[8px]'], mini: ['text-[9px]', 'text-[7.5px]', 'text-[6.5px]', 'text-[6px]'], big: ['text-base', 'text-sm', 'text-xs', 'text-[10px]'] }[size][fit]
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} aria-pressed={onClick ? marked : undefined} aria-label={onClick ? `${text}${marked ? ', marked' : ''}` : undefined}
      className={`cardframe relative flex aspect-square items-center justify-center overflow-hidden rounded-lg p-0.5 ${wrong ? 'ring-4 ring-bad' : highlight ? 'ring-4 ring-ok' : ''}`}
      style={{ '--frame': frame }}>
      {square?.image
        ? <QuestionImage path={square.image} className="h-full w-full object-cover" />
        : <span lang="en" className={`w-full text-center font-bold leading-tight [hyphens:auto] [overflow-wrap:anywhere] ${small}`}>{text}</span>}
      {marked && <span className="drop absolute inset-0 flex items-center justify-center rounded-md bg-[#6b3a1e]/15"><Bean className={`opacity-85 ${size === 'big' ? 'h-8 w-9' : size === 'mini' ? 'h-4 w-5' : 'h-5 w-6'}`} /></span>}
    </Tag>
  )
}

// A whole board (read-only, for the projector and the results)
export function Board({ squares, marked = [], wrong = [], size = 'big' }) {
  const set = new Set(marked)
  const bad = new Set(wrong)
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {Array.from({ length: 25 }, (_, i) => <Square key={i} index={i} square={squares?.[i]} marked={set.has(i)} wrong={bad.has(i)} size={size} />)}
    </div>
  )
}

// The caller's card: card number and the clue (never the answer)
export function CallCard({ call, big = false }) {
  if (!call) return null
  return (
    <div key={call.number} className={`cardframe flip rounded-3xl text-center ${big ? 'p-8' : 'p-4'}`} style={{ '--frame': FRAMES[call.number % FRAMES.length] }}>
      <p className={`font-display text-muted ${big ? 'text-2xl' : 'text-base'}`}>Nº {call.number}</p>
      {call.image && <QuestionImage path={call.image} className={`mx-auto mt-2 ${big ? 'max-h-64' : 'max-h-32'}`} />}
      <p className={`mt-2 font-semibold leading-snug ${big ? 'text-4xl' : 'text-lg'}`}><MathText text={call.text} /></p>
    </div>
  )
}

// A little 5×5 picture of a pattern
export function PatternPicture({ cells = [], className = 'h-10 w-10' }) {
  const on = new Set(cells)
  return (
    <svg viewBox="0 0 50 50" className={className} aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => (
        <rect key={i} x={(i % 5) * 10 + 1} y={Math.floor(i / 5) * 10 + 1} width="8" height="8" rx="1.5"
          fill={on.has(i) ? '#d6336c' : i === FREE ? '#f2a20c' : '#e5c58f'} />
      ))}
    </svg>
  )
}

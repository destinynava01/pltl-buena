// Change these to rebrand the game.
export const SITE_NAME = '¡Buena!'
export const SITE_TAGLINE = 'The caller reads a clue. You find the answer on your board. Shout ¡Buena!'
export const HUB_URL = 'https://pltl-game-hub.vercel.app'

export const BOARD_CARDS = 24 // a 5×5 board with a free center
export const FREE = 12

// The patterns (the same ids the server uses). `show` is one example of the pattern, for its little picture.
const row = (r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)
const col = (c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)
export const PATTERNS = [
  { id: 'line', name: 'Any line', what: 'A full row, column or diagonal', show: row(2) },
  { id: 'corners', name: 'Four corners', what: 'The four corner squares', show: [0, 4, 20, 24] },
  { id: 'frame', name: 'Picture frame', what: 'The whole outside edge', show: [...new Set([...row(0), ...row(4), ...col(0), ...col(4)])] },
  { id: 'x', name: 'The X', what: 'Both diagonals', show: [0, 6, 12, 18, 24, 4, 8, 16, 20] },
  { id: 'plus', name: 'The plus', what: 'The middle row and the middle column', show: [...new Set([...row(2), ...col(2)])] },
  { id: 'center', name: 'Center square', what: 'The 3×3 block in the middle', show: [6, 7, 8, 11, 12, 13, 16, 17, 18] },
  { id: 'stamp', name: 'Postage stamp', what: 'Any 2×2 block in a corner', show: [0, 1, 5, 6] },
  { id: 'l', name: 'The L', what: 'The left column and the bottom row', show: [...new Set([...col(0), ...row(4)])] },
  { id: 'full', name: 'Full board', what: 'Every square', show: Array.from({ length: 25 }, (_, i) => i) },
]
export const patternOf = (id) => PATTERNS.find((p) => p.id === id) ?? PATTERNS[0]

// The caller can call by itself every few seconds (or wait for the leader)
export const AUTO_CALL = [null, 8, 12, 20]

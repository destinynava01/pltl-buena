# ¡Buena!

A PLTL call-and-mark board game (our own game, in the spirit of a classic Mexican picture-card game). Every phone gets
its own 5×5 board of answers, words and pictures, with a free center. The projector is the caller: it turns over one
card at a time and shows (and reads aloud) its clue, never its answer. Students drop a bean on the matching square.
Complete the round's pattern and press ¡Buena!: every bean is checked, and a bean on a card that wasn't called puts
that student out for the round.

- Patterns: any line (default), four corners, picture frame, the X, the plus, center square, postage stamp, the L,
  full board. Each round uses the next pattern the leader picked.
- After every round the projector shows the winner's board and every called card with its answer (the leader can
  flag a bad card for the reviewers).
- Results with an Excel download.

## Pages

| Path | Who | What |
|---|---|---|
| `/` | Leader | Lobby (chapters, patterns), then the caller on the projector, then results |
| `/join` | Students | Join with the code, get a board each round, drop beans, press ¡Buena! |
| `/submit` | Leaders | Submit cards: a word or a picture, plus 1–3 clues, filed under a chapter |
| `/review` | Reviewers | Approve, edit, reject cards; fix cards flagged from a game |

## Content

Its own cards (`bn_cards`) plus, with the lobby switch (on by default), the short answers of the shared question
bank's approved multiple-choice questions (the question becomes the clue). Courses: every course Jeopardy or
Monopoly uses.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the shared PLTL Supabase project's URL and publishable key.
3. `npm run dev`

The backend (tables `bn_*`, functions `bn-game`, `bn-play`, `bn-cards`, `bn-card-review`, rules in
`_shared/buena.ts`) lives in the `supabase-backend` repository.

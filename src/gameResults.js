// The results as a spreadsheet: Standings (rounds won) and Cards (every card called, round by round, with its answer).
// The Excel library loads only when someone downloads.
export async function downloadResults(report) {
  const XLSX = await import('xlsx')
  const book = XLSX.utils.book_new()
  const add = (name, rows, widths) => {
    const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'Nothing to show.' }])
    sheet['!cols'] = widths.map((wch) => ({ wch }))
    XLSX.utils.book_append_sheet(book, sheet, name)
  }
  add('Standings', report.standings.map((s) => ({ Student: s.name, 'Rounds won': s.wins })), [28, 12])
  add('Rounds', report.rounds.map((r) => ({ Round: r.round, Pattern: r.pattern, Winner: r.winner ?? '', 'Cards called': r.called.length })), [8, 16, 24, 13])
  add('Cards', report.rounds.flatMap((r) => r.called.map((c) => ({ Round: r.round, '#': c.number, Answer: c.face, Clue: c.clue }))), [8, 5, 28, 80])
  const today = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(book, `Buena-results-${today}.xlsx`)
}

/** "Vai a quel punto di un'altra sezione": la destinazione legge il segnalibro appena si apre. */
let pending: string | null = null

export const jumpTo = (anchor: string) => {
  pending = anchor
}

export const takeJump = () => {
  const a = pending
  pending = null
  return a
}

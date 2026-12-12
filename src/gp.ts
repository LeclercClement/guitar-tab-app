// Logique pure du lecteur Guitar Pro : piste par défaut, boucle par mesures, tempo, taille.

// La première piste à cordes non percussive (guitare, basse), sinon la première.
export function defaultTrack(tracks: { isPercussion: boolean; staves: { isStringed: boolean }[] }[]) {
  return Math.max(0, tracks.findIndex((t) => !t.isPercussion && t.staves.some((s) => s.isStringed)))
}

// Boucle en numéros de mesure (0 = première), bornes comprises.
export interface BarLoop {
  a?: number
  b?: number
}

// A ou B à la mesure `bar` : B dans la mesure de A boucle une mesure, B avant A (ou A après B) échange,
// B sans A met A au début.
export function placeBar(loop: BarLoop, which: 'a' | 'b', bar: number): BarLoop {
  const other = which === 'a' ? loop.b : (loop.a ?? 0)
  if (other === undefined) return { a: bar }
  return { a: Math.min(bar, other), b: Math.max(bar, other) }
}

// BPM affiché : tempo de départ × %, arrondi.
export const bpm = (tempo: number, percent: number) => Math.round((tempo * percent) / 100)

// Taille de la partition : 75 à 200 % par pas de 25.
export const stepScale = (scale: number, step: number) => Math.min(200, Math.max(75, scale + 25 * step))

// Aller à la mesure `bar` sort-il de la boucle active ? (alors la boucle est désactivée, A et B gardés)
export const leavesLoop = (loop: BarLoop, looping: boolean, bar: number) =>
  looping && loop.b !== undefined && (bar < loop.a! || bar > loop.b)

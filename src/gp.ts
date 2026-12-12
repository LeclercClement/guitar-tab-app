import { nearestSpeed } from './player.ts'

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

// Réglages du lecteur Guitar Pro retenus pour son fichier (étape 8).
export interface GpSettings {
  speed: number
  scale: number
  track: number
  mute: boolean[]
  solo: boolean[]
  loop: BarLoop
  looping: boolean
}

const isIndex = (n: unknown, count: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < count
const flags = (list: unknown, count: number) =>
  Array.isArray(list) && list.length === count && list.every((v) => typeof v === 'boolean') ? list : Array<boolean>(count).fill(false)

// Réglages enregistrés rendus applicables à la partition chargée : boucle au-delà des mesures effacée, piste
// inexistante remplacée par `fallbackTrack`, muet / solo d'une autre longueur ignorés, bornes respectées.
export function fitGpSettings(saved: Partial<GpSettings> | undefined, trackCount: number, barCount: number, fallbackTrack: number): GpSettings {
  const { a, b } = saved?.loop ?? {}
  const loop: BarLoop = isIndex(a, barCount) && (b === undefined || (isIndex(b, barCount) && b >= a)) ? (b === undefined ? { a } : { a, b }) : {}
  return {
    speed: nearestSpeed(typeof saved?.speed === 'number' ? saved.speed : 100),
    scale: stepScale(typeof saved?.scale === 'number' ? Math.round(saved.scale / 25) * 25 : 100, 0),
    track: isIndex(saved?.track, trackCount) ? saved.track : fallbackTrack,
    mute: flags(saved?.mute, trackCount),
    solo: flags(saved?.solo, trackCount),
    loop,
    looping: saved?.looping === true && loop.b !== undefined,
  }
}

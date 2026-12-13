// Logique pure du lecteur vidéo : vitesse, boucle A-B, temps affichés et lus.
import { plural } from './library.ts'

// Vitesse en % : de 25 à 100 par pas de 5.
export const speeds = Array.from({ length: 16 }, (_, i) => 25 + i * 5)
// Valeur voisine dans la liste (celles de YouTube, par exemple), bornée à ses extrémités.
export function stepSpeed(percent: number, step: number, list = speeds) {
  const next = step > 0 ? list.find((s) => s > percent) : list.findLast((s) => s < percent)
  return next ?? (step > 0 ? list[list.length - 1] : list[0])
}
export const speedText = (percent: number) => `${percent} %` // espace fine insécable

export interface Loop {
  a?: number
  b?: number
}

export const minLoop = 0.5

// Pose A ou B à `time` : A et B restent rangés et séparés d'au moins 0,5 s. Poser A après B (ou B avant A)
// les échange, B trop près de A est repoussé à A + 0,5 s, B sans A met A au début.
export function placeLoopPoint(loop: Loop, which: 'a' | 'b', time: number, duration: number): Loop {
  const t = Math.min(Math.max(time, 0), duration)
  const other = which === 'a' ? loop.b : (loop.a ?? 0)
  if (other === undefined) return { a: t }
  if (t > other || (t === other && which === 'b')) {
    const b = Math.min(Math.max(t, other + minLoop), duration)
    return { a: Math.max(0, Math.min(other, b - minLoop)), b }
  }
  const a = Math.max(Math.min(t, other - minLoop), 0)
  return { a, b: Math.max(other, a + minLoop) }
}

// « 1:23 », ou « 1:23,4 » au dixième ; « –:–– » tant que la durée est inconnue.
export function formatTime(seconds: number, tenths = false): string {
  if (!Number.isFinite(seconds)) return '–:––'
  const d = tenths ? Math.round(seconds * 10) : Math.floor(seconds) * 10
  const s = Math.floor(d / 10)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${tenths ? `,${d % 10}` : ''}`
}

// Temps lu par VoiceOver : « 45 secondes », « 1 minute 23 », « 1 heure 2 minutes 3 ».
export function spokenTime(seconds: number): string {
  const s = Math.floor(seconds)
  if (s < 60) return plural(s, 'seconde', 'secondes')
  const h = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  const r = s % 60
  return [h && plural(h, 'heure', 'heures'), (m || (h && r)) && plural(m, 'minute', 'minutes'), r]
    .filter(Boolean)
    .join(' ')
}

export const positionText = (time: number, duration: number) => `${spokenTime(time)} sur ${spokenTime(duration)}`

// Image par image : vise le milieu de l'image voisine (le 0,01 absorbe l'arrondi sur une frontière).
export const frameTarget = (now: number, f: number, dir: number) =>
  Math.max(0, (Math.floor(now / f + 0.01) + dir + 0.5) * f)

// Hauteur : −12 à +12 demi-tons, réglage fin de −50 à +50 cents par pas de 5.
export const stepSemitones = (semis: number, step: number) => Math.min(12, Math.max(-12, semis + step))
export const stepCents = (cents: number, step: number) => Math.min(50, Math.max(-50, cents + 5 * step))

// Signe toujours écrit, vrai signe moins, virgule décimale : « +2 », « −0,3 », « 0 ».
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${String(Math.abs(n)).replace('.', ',')}`

// Texte du bouton de la barre : le total en demi-tons, toujours au dixième s'il y a des cents (« +2,2 » pour +2 et +15 cents, « +1,0 » pour +1 et −5 cents).
export function pitchText(semis: number, cents: number): string {
  const total = semis * 100 + cents
  if (!cents) return signed(semis)
  const tenths = Math.sign(total) * Math.round(Math.abs(total) / 10)
  return `${tenths > 0 ? '+' : tenths < 0 ? '−' : ''}${(Math.abs(tenths) / 10).toFixed(1).replace('.', ',')}`
}

const semitoneUnit = (n: number) => (Math.abs(n) > 1 ? 'demi-tons' : 'demi-ton')
export const semitonesText = (semis: number) => `${signed(semis)} ${semitoneUnit(semis)}`
export const centsText = (cents: number) => `${signed(cents)} cents`

// Valeur dite : « plus 2 demi-tons », « moins 1 demi-ton, plus 15 cents », « 0 demi-ton ».
export function spokenPitch(semis: number, cents: number): string {
  const word = (n: number) => (n > 0 ? 'plus ' : 'moins ') + Math.abs(n)
  const parts = [semis && `${word(semis)} ${semitoneUnit(semis)}`, cents && `${word(cents)} cents`].filter(Boolean)
  return parts.length ? parts.join(', ') : '0 demi-ton'
}

// Aide « capo » (sans tenir compte des cents).
export function pitchHelp(semis: number): string {
  const n = Math.abs(semis)
  if (!semis) return "Son d'origine"
  if (semis > 0) return `Comme un capo en case ${n}, ou pour jouer en accordage standard une vidéo accordée ${n} ${semitoneUnit(n)} plus bas`
  return `Pour jouer sans capo une vidéo jouée avec un capo en case ${n}, ou avec une guitare accordée ${n} ${semitoneUnit(n)} plus bas`
}

// Point d'une tablature PDF : page (à partir de 0), hauteur dans la page (0 en haut, 1 en bas) et position
// horizontale (0 à gauche, 1 à droite) pour viser une mesure ou une note ; sans `x`, toute la ligne.
export interface TabPoint {
  page: number
  at: number
  x?: number
}

// Repères (marque-pages) : un instant et un nom facultatif, toujours triés par temps. `tabs` : sa place sur
// chaque tablature PDF du morceau, par nom de fichier (fiche reperes-pdf).
export interface Marker {
  time: number
  name?: string
  tabs?: Record<string, TabPoint>
}

// Place le repère i sur la tablature `file`, ou l'en retire sans `point`. Les autres tablatures ne changent pas.
export function placeOnTab(markers: Marker[], i: number, file: string, point?: TabPoint): Marker[] {
  return markers.map((m, j) => {
    if (j !== i) return m
    const tabs = { ...m.tabs }
    if (point) tabs[file] = point
    else delete tabs[file]
    return Object.keys(tabs).length ? { ...m, tabs } : { time: m.time, ...(m.name !== undefined && { name: m.name }) }
  })
}

// Ajoute un repère à sa place ; à moins de 0,5 s d'un autre, rien n'est ajouté et `index` désigne cet autre.
export function addMarker(markers: Marker[], time: number) {
  const near = markers.findIndex((m) => Math.abs(m.time - time) < minLoop)
  if (near >= 0) return { markers, index: near, added: false }
  const next = [...markers, { time }].sort((x, y) => x.time - y.time)
  return { markers: next, index: next.findIndex((m) => m.time === time), added: true }
}

// Précédent : dernier repère avant la position − 1 s (on peut réentendre la section entamée), sinon -1 (le début).
export const previousMarker = (markers: Marker[], now: number) => markers.findLastIndex((m) => m.time < now - 1)
// Suivant : premier repère après la position (le 0,05 évite de rester sur celui où l'on vient de sauter), sinon -1.
export const nextMarker = (markers: Marker[], now: number) => markers.findIndex((m) => m.time > now + 0.05)
// Section en cours : dernier repère atteint, -1 avant le premier.
export const currentMarker = (markers: Marker[], now: number) => markers.findLastIndex((m) => m.time <= now)

// Section n : du repère au suivant, ou à la fin.
export const markerSection = (markers: Marker[], i: number, duration: number): Loop =>
  placeLoopPoint({ a: markers[i].time }, 'b', markers[i + 1]?.time ?? duration, duration)

// Décale un repère de ±0,1 s, sans sortir de la vidéo ni passer à moins de 0,5 s de ses voisins.
export function nudgeMarker(markers: Marker[], i: number, delta: number, duration: number): Marker[] {
  const lo = i > 0 ? markers[i - 1].time + minLoop : 0
  const hi = i < markers.length - 1 ? markers[i + 1].time - minLoop : duration
  const time = Math.round(Math.min(Math.max(markers[i].time + delta, lo), hi) * 10) / 10
  return markers.map((m, j) => (j === i ? { ...m, time } : m))
}

// Sans nom, le temps tient lieu de nom.
export const markerName = (m: Marker) => m.name || formatTime(m.time)

// Deux lecteurs à l'écran (vidéo et Guitar Pro) : le dernier touché ou lancé devient actif et reçoit les
// touches communes ; lancer l'un met l'autre en pause.
// Le lecteur vidéo s'annonce au montage et se retire (null) au démontage : sans lui, la tablature est active.
export interface ActiveDetail {
  owner: object | null
  playing: boolean
}
export let activeOwner: object | null = null
export function activate(owner: object | null, playing = false) {
  activeOwner = owner
  window.dispatchEvent(new CustomEvent<ActiveDetail>('player-active', { detail: { owner, playing } }))
}

// Touches données au lecteur actif seulement ; les autres restent à leur lecteur (fiche étape 7).
export function commonKey(key: string, event: { shiftKey: boolean; altKey: boolean }) {
  if (['ArrowUp', 'ArrowDown'].includes(key)) return !event.shiftKey
  if (['ArrowLeft', 'ArrowRight'].includes(key)) return !event.altKey
  return [' ', '0', 'à', 'Home', '-', '+', '=', 'a', 'b', 'l', 'Backspace'].includes(key)
}

// Libellé et bulle d'aide avec le raccourci : « Lecture (Espace) ».
export const tip = (label: string, key: string) => ({ 'aria-label': label, title: `${label} (${key})` })

// Réglages d'un lecteur vidéo retenus pour son fichier (étape 8). La position de lecture ne l'est pas.
export interface VideoSettings {
  speed: number
  semis: number
  cents: number
  loop: Loop
  looping: boolean
}

// Vitesse de la liste la plus proche (YouTube en propose moins).
export const nearestSpeed = (percent: number, list = speeds) =>
  list.reduce((best, s) => (Math.abs(s - percent) < Math.abs(best - percent) ? s : best))

const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)

// Réglages enregistrés rendus applicables : ce qui ne colle plus (vitesse absente, boucle au-delà de la durée,
// valeur hors bornes, donnée abîmée) est remplacé en silence par la valeur par défaut.
export function fitVideoSettings(saved: Partial<VideoSettings> | undefined, list = speeds, duration = Infinity): VideoSettings {
  const { a, b } = saved?.loop ?? {}
  const validA = typeof a === 'number' && a >= 0 && a < duration
  const validB = b === undefined || (typeof b === 'number' && b > a! && b <= duration)
  const loop: Loop = validA && validB ? (b === undefined ? { a } : { a, b }) : {}
  return {
    speed: nearestSpeed(num(saved?.speed, 100), list),
    semis: stepSemitones(Math.round(num(saved?.semis, 0)), 0),
    cents: stepCents(Math.round(num(saved?.cents, 0) / 5) * 5, 0),
    loop,
    looping: saved?.looping === true && loop.b !== undefined,
  }
}

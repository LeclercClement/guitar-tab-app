// Logique pure du lecteur vidéo : vitesse, boucle A-B, temps affichés et lus.
import { plural } from './library.ts'

// Vitesse en % : de 25 à 100 par pas de 5.
export const speeds = Array.from({ length: 16 }, (_, i) => 25 + i * 5)
export const stepSpeed = (percent: number, step: number) => Math.min(100, Math.max(25, percent + 5 * step))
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

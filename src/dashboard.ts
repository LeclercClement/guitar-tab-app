// Calculs du tableau de bord « Ma pratique » (fiche tableau-de-bord). Fonctions pures.
import { addDays, today } from './guitars.ts'
import { byName, bySong, type Song } from './library.ts'
import type { PracticeLog } from './practice.ts'

const refreshDays = 60

// Une valeur lue d'une sauvegarde peut être n'importe quoi : seuls les nombres positifs comptent.
const entries = (log: PracticeLog | undefined) => Object.entries(log ?? {}).filter(([, s]) => typeof s === 'number' && s > 0)
export const songPractice = (song: Song) => entries(song.practice).reduce((sum, [, s]) => sum + s, 0)
const lastPlayedDay = (song: Song) => entries(song.practice).reduce((last, [day]) => (day > last ? day : last), '')

// Les « Plus tard » sont des envies, pas du travail : ils sortent du total.
export function donePercent(songs: Song[]) {
  const total = songs.filter((s) => s.status !== 'later').length
  if (!total) return null
  const done = songs.filter((s) => s.status === 'done').length
  return { done, total, percent: Math.round((done / total) * 100) }
}

// Morceaux terminés (encore Terminé) dont l'état date de cette année, et de ce mois-ci.
export function doneThisYear(songs: Song[], day: string) {
  const dates = songs.filter((s) => s.status === 'done' && s.statusAt !== undefined).map((s) => today(new Date(s.statusAt!)))
  return { year: dates.filter((d) => d.slice(0, 4) === day.slice(0, 4)).length, month: dates.filter((d) => d.slice(0, 7) === day.slice(0, 7)).length }
}

// La plus haute vitesse retenue parmi les lecteurs du morceau (en %), absente sans réglage de vitesse.
export function workSpeed(song: Song): number | undefined {
  const speeds = Object.values(song.settings ?? {}).flatMap((s) => {
    const speed = (s as { speed?: unknown }).speed
    return typeof speed === 'number' && speed > 0 ? [Math.min(100, speed)] : []
  })
  return speeds.length ? Math.max(...speeds) : undefined
}

// Morceaux en cours : le dernier joué en premier, puis le dernier passé En cours.
export function learningSongs(songs: Song[]) {
  return songs
    .filter((s) => s.status === 'learning')
    .sort((a, b) => lastPlayedDay(b).localeCompare(lastPlayedDay(a)) || (b.statusAt ?? 0) - (a.statusAt ?? 0) || bySong(a, b))
}

export interface ArtistStats {
  artist: string // '' : sans artiste
  done: number
  open: number // À travailler et En cours
  total: number // sans les Plus tard
}

// Classement : le plus de terminés, puis le meilleur pourcentage, puis l'ordre alphabétique.
export function artistRanking(songs: Song[]): ArtistStats[] {
  const stats = new Map<string, ArtistStats>()
  for (const song of songs) {
    if (song.status === 'later') continue
    const s = stats.get(song.artist) ?? { artist: song.artist, done: 0, open: 0, total: 0 }
    s.total++
    if (song.status === 'done') s.done++
    else s.open++
    stats.set(song.artist, s)
  }
  return [...stats.values()].sort((a, b) => b.done - a.done || b.done / b.total - a.done / a.total || byName(a.artist, b.artist))
}

// Le plus de terminés (égalité : le plus de morceaux, puis l'alphabet). « Sans artiste » n'est pas candidat.
export function favoriteArtist(ranking: ArtistStats[]) {
  return ranking.filter((a) => a.artist && a.done).sort((a, b) => b.done - a.done || b.total - a.total || byName(a.artist, b.artist))[0]
}
// Le plus de morceaux pas encore terminés.
export function artistToWork(ranking: ArtistStats[]) {
  return ranking.filter((a) => a.artist && a.open).sort((a, b) => b.open - a.open || b.total - a.total || byName(a.artist, b.artist))[0]
}

// Les morceaux les plus joués sur les `days` derniers jours, aujourd'hui compris.
export function topPlayed(songs: Song[], day: string, days = 30, count = 5) {
  const from = addDays(day, -(days - 1))
  return songs
    .map((song) => ({ song, seconds: entries(song.practice).reduce((sum, [d, s]) => (d >= from && d <= day ? sum + s : sum), 0) }))
    .filter((p) => p.seconds >= 1)
    .sort((a, b) => b.seconds - a.seconds || bySong(a.song, b.song))
    .slice(0, count)
}

// Terminés par mois sur les 12 derniers mois (le dernier est le mois en cours).
export function doneByMonth(songs: Song[], day: string) {
  const [y, m] = day.split('-').map(Number)
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 12 + i, 1))
    return { month: date.toISOString().slice(0, 7), count: 0 }
  })
  for (const song of songs) {
    if (song.status !== 'done' || song.statusAt === undefined) continue
    const entry = months.find((e) => e.month === today(new Date(song.statusAt!)).slice(0, 7))
    if (entry) entry.count++
  }
  return months
}

// Terminés pas rejoués depuis plus de 2 mois : jamais rejoués d'abord, puis le plus ancien.
export function toRefresh(songs: Song[], now: number) {
  const limit = now - refreshDays * 86_400_000
  return songs
    .filter((s) => s.status === 'done' && (s.playedAt === undefined || s.playedAt < limit))
    .sort((a, b) => (a.playedAt ?? -Infinity) - (b.playedAt ?? -Infinity) || bySong(a, b))
}

// « 45 s », « 12 min », « 1 h 05 », « 12 h » (espaces insécables) ; « – » pour rien.
export function practiceLabel(seconds: number) {
  const s = Math.round(seconds)
  if (s <= 0) return '–'
  if (s < 60) return `${s}\u00a0s`
  const minutes = Math.floor(s / 60)
  if (minutes < 60) return `${minutes}\u00a0min`
  const hours = Math.floor(minutes / 60)
  if (hours >= 10) return `${hours}\u00a0h`
  return `${hours}\u00a0h\u00a0${String(minutes % 60).padStart(2, '0')}`
}

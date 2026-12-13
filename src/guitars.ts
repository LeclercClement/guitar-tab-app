// Guitares et changements de cordes : durées, moyennes et libellés (fonctions pures).
import { plural } from './library.ts'

export type GuitarKind = 'electric' | 'acoustic' | 'classical' | 'bass'

export interface StringChange {
  id: string
  date: string // « 2026-12-12 », jour local : pas d'heure, donc pas de souci de fuseau
  brand: string
  set?: string // référence : « Regular Slinky »
  gauge?: string // tirant : « 10-46 »
  price?: number // euros
  rating?: number // 1 à 5
  note?: string
}

export interface Guitar {
  id: string
  name: string
  model?: string
  kind?: GuitarKind
  archived?: boolean
  changes: StringChange[]
}

export const kindLabels: Record<GuitarKind, string> = { electric: 'Électrique', acoustic: 'Folk', classical: 'Classique', bass: 'Basse' }

const dayMs = 86_400_000
const utc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / dayMs)
export const addDays = (date: string, days: number) => new Date(utc(date) + days * dayMs).toISOString().slice(0, 10)
export function today(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// « 12 déc. 2026 » ; sans l'année : « 12 janvier ».
export function formatDate(date: string, withYear = true) {
  const options: Intl.DateTimeFormatOptions = withYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'long' }
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(utc(date))
}

export function durationLabel(days: number) {
  if (days < 14) return plural(days, 'jour', 'jours')
  if (days < 60) return `${Math.floor(days / 7)} semaines`
  if (days < 365) return `${Math.floor(days / 30)} mois`
  const years = plural(Math.floor(days / 365), 'an', 'ans')
  const months = Math.min(11, Math.floor((days % 365) / 30))
  return months ? `${years} et ${months} mois` : years
}

export const sinceLabel = (days: number) => (days <= 0 ? 'posées aujourd’hui' : `depuis ${durationLabel(days)}`)

export const describeSet = (c: Pick<StringChange, 'brand' | 'set' | 'gauge'>) => [c.brand, c.set, c.gauge].filter(Boolean).join(' ')

// Ordre de pose ; à date égale, l'ordre de saisie (tri stable).
export const sortChanges = (changes: StringChange[]) => [...changes].sort((a, b) => a.date.localeCompare(b.date))
export const currentSet = (guitar: Guitar) => sortChanges(guitar.changes).at(-1)

// Jeux retirés, avec leur durée : le jeu en place n'en a pas encore.
export function wornSets(guitar: Guitar) {
  const changes = sortChanges(guitar.changes)
  return changes.slice(0, -1).map((change, i) => ({ change, days: daysBetween(change.date, changes[i + 1].date) }))
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined)
export const averageDays = (guitars: Guitar[]) => average(guitars.flatMap(wornSets).map((s) => s.days))

// Pose actuelle + durée moyenne de la guitare (à défaut, de toutes les guitares).
export function nextChange(guitar: Guitar, all: Guitar[]) {
  const current = currentSet(guitar)
  const days = averageDays([guitar]) ?? averageDays(all)
  return current && days !== undefined ? addDays(current.date, Math.round(days)) : undefined
}

export function nextLabel(next: string, now: string) {
  const days = daysBetween(now, next)
  if (days >= 0) return `Vers le ${formatDate(next, next.slice(0, 4) !== now.slice(0, 4))}`
  return `Prévu il y a ${durationLabel(-days)}`
}

export interface SetStats {
  label: string
  count: number
  average?: number
  min?: number
  max?: number
  rating?: number
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr')

// Par marque (ou par jeu) : sans tenir compte des majuscules ni des espaces, avec l'écriture la plus récente.
// Les plus longues durées d'abord ; sans jeu retiré, en bas.
export function statsBy(guitars: Guitar[], key: (change: StringChange) => string): SetStats[] {
  const groups = new Map<string, { label: string; date: string; count: number; days: number[]; ratings: number[] }>()
  for (const guitar of guitars) {
    const changes = sortChanges(guitar.changes)
    changes.forEach((change, i) => {
      const label = key(change)
      const group = groups.get(normalize(label)) ?? { label, date: change.date, count: 0, days: [], ratings: [] }
      if (change.date >= group.date) Object.assign(group, { label, date: change.date })
      group.count++
      if (changes[i + 1]) group.days.push(daysBetween(change.date, changes[i + 1].date))
      if (change.rating) group.ratings.push(change.rating)
      groups.set(normalize(label), group)
    })
  }
  return [...groups.values()]
    .map(({ label, count, days, ratings }) => ({
      label,
      count,
      average: average(days),
      min: days.length ? Math.min(...days) : undefined,
      max: days.length ? Math.max(...days) : undefined,
      rating: average(ratings),
    }))
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || b.count - a.count || a.label.localeCompare(b.label, 'fr'))
}

// « En bref » : moyenne générale, changements et coût de l'année, marque la plus posée, prochain changement.
export function summary(guitars: Guitar[], now: string) {
  const year = now.slice(0, 4)
  const thisYear = guitars.flatMap((g) => g.changes).filter((c) => c.date.startsWith(year))
  const prices = thisYear.flatMap((c) => (c.price === undefined ? [] : [c.price]))
  const brands = statsBy(guitars, (c) => c.brand).sort((a, b) => b.count - a.count)
  const next = guitars
    .filter((g) => !g.archived)
    .flatMap((guitar) => {
      const date = nextChange(guitar, guitars)
      return date ? [{ guitar, date }] : []
    })
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  return {
    average: averageDays(guitars),
    year,
    count: thisYear.length,
    cost: prices.length ? prices.reduce((a, b) => a + b, 0) : undefined,
    topBrand: brands[0]?.label,
    next,
  }
}

// Texte du rappel de sauvegarde.
export function unsavedText(songs: number, guitars: number) {
  if (!guitars) return `${plural(songs, 'morceau a', 'morceaux ont')} des réglages non sauvegardés.`
  const g = plural(guitars, 'guitare', 'guitares')
  if (!songs) return `${g} ${guitars > 1 ? 'ont' : 'a'} des modifications non sauvegardées.`
  return `${plural(songs, 'morceau', 'morceaux')} et ${g} ont des modifications non sauvegardées.`
}

// Guitares d'un fichier de sauvegarde : seules les entrées lisibles sont gardées.
export function readGuitars(value: unknown): Guitar[] {
  if (!Array.isArray(value)) return []
  const isText = (v: unknown) => typeof v === 'string'
  return value.flatMap((g) =>
    g && isText(g.id) && isText(g.name) && Array.isArray(g.changes)
      ? [
          {
            ...g,
            changes: g.changes
              .filter((c: StringChange) => c && isText(c.id) && isText(c.brand) && /^\d{4}-\d{2}-\d{2}$/.test(c.date))
              .map((c: StringChange) => ({ ...c, price: Number.isFinite(c.price) ? c.price : undefined, rating: Number.isInteger(c.rating) ? c.rating : undefined })),
          },
        ]
      : [],
  )
}

// Restauration : une guitare modifiée ou supprimée ici depuis la dernière sauvegarde n'est pas touchée ; sinon, une guitare absente ici est ajoutée ; une guitare non modifiée ici depuis la dernière sauvegarde
// prend la version du fichier ; une guitare absente du fichier est gardée (la suppression ne se propage pas).
export function applyGuitarBackup(local: Guitar[], saved: Guitar[], skip: string[]): Guitar[] {
  const known = new Map(local.map((g) => [g.id, g]))
  return saved.filter((g) => !skip.includes(g.id) && JSON.stringify(known.get(g.id)) !== JSON.stringify(g))
}

// Adresse de la page : « #guitares » (liste) ou « #guitares/<id> » (une guitare). null : une autre page.
export const guitarsHash = (id?: string) => (id ? `#guitares/${encodeURIComponent(id)}` : '#guitares')
export function guitarsRoute(hash: string): { id: string | null } | null {
  if (hash === '#guitares') return { id: null }
  if (!hash.startsWith('#guitares/')) return null
  try {
    return { id: decodeURIComponent(hash.slice('#guitares/'.length)) }
  } catch {
    return { id: null }
  }
}

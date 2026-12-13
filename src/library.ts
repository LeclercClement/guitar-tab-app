// Logique pure de la bibliothèque : regroupement des fichiers importés, comparaison pour le réimport, textes.
import type { MetronomeSettings } from './metronome.ts'
import type { Marker } from './player.ts'
import { parseYouTube } from './youtube.ts'

export interface StoredFile {
  name: string
  size: number
  lastModified: number
  type: string
}

export interface Song {
  id: string // « Artiste/Morceau », ou « Morceau » sans artiste
  artist: string // '' : sans artiste
  name: string
  files: StoredFile[] // tablatures triées, puis la vidéo
  youtubeUrl?: string
  importedAt: number
  markers?: Marker[] // repères du lecteur vidéo, gardés au réimport
  // Réglages retrouvés à l'ouverture (étape 8), gardés au réimport.
  split?: { side: number; stacked: number } // séparation, côte à côte et l'une sous l'autre
  tab?: string // nom du fichier de la tablature choisie
  settings?: Record<string, object> // réglages de chaque lecteur, par nom de fichier (« youtube.txt » pour YouTube)
  metronome?: MetronomeSettings
  status?: 'learning' | 'done' | 'later' // absent : À travailler
  playedAt?: number // dernière lecture cochée à la main (ms) ; absent : jamais rejoué
  box?: number // répétition espacée : boîte 0 à 4 (intervalle de reprise) ; absent : jamais noté
  statusAt?: number // dernier changement d'état (ms) ; absent pour les états donnés avant le tableau de bord
  practice?: Record<string, number> // journal de jeu : secondes jouées par jour local (« 2026-12-13 »)
}

export interface SongGroup {
  id: string
  artist: string
  name: string
  tabs: File[]
  video?: File
  youtube?: File
}

type FileKind = 'pdf' | 'gp' | 'video'

const kinds: Record<string, FileKind> = {
  pdf: 'pdf',
  gp: 'gp',
  gpx: 'gp',
  gp3: 'gp',
  gp4: 'gp',
  gp5: 'gp',
  mp4: 'video',
  mov: 'video',
  m4v: 'video',
  webm: 'video',
}

export function fileKind(name: string): FileKind | undefined {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? kinds[name.slice(dot + 1).toLowerCase()] : undefined
}

export const byName = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true })

// Artistes dans l'ordre français, « Sans artiste » à la fin ; morceaux triés dans chaque artiste.
export const bySong = (a: Pick<Song, 'artist' | 'name'>, b: Pick<Song, 'artist' | 'name'>) =>
  Number(!a.artist) - Number(!b.artist) || byName(a.artist, b.artist) || byName(a.name, b.name)

// Chemins attendus : « Guitare/<Artiste>/<Morceau>/<fichier> », ou « Guitare/<Morceau>/<fichier> » sans artiste.
// Un morceau est le dossier parent direct d'un fichier reconnu. Les fichiers à la racine, les dossiers
// plus profonds et tout ce qui est caché (nom commençant par « . ») sont ignorés, ainsi qu'un fichier posé
// directement dans un dossier artiste (« Guitare/Eagles/discographie.pdf ») : ce n'est pas un morceau.
export function groupFiles(files: File[]): SongGroup[] {
  const paths = files
    .map((file) => ({ file, parts: file.webkitRelativePath.normalize('NFC').split('/') }))
    .filter(({ parts }) => parts.length >= 3 && parts.length <= 4 && !parts.some((p) => p.startsWith('.')))
  const artists = new Set(paths.filter(({ parts }) => parts.length === 4).map(({ parts }) => parts[1]))
  const groups = new Map<string, SongGroup>()
  for (const { file, parts } of paths) {
    if (parts.length === 3 && artists.has(parts[1])) continue
    const kind = fileKind(file.name)
    const youtube = file.name.toLowerCase() === 'youtube.txt'
    if (!kind && !youtube) continue
    const [artist, name] = parts.length === 4 ? parts.slice(1, 3) : ['', parts[1]]
    const id = parts.slice(1, -1).join('/')
    let group = groups.get(id)
    if (!group) groups.set(id, (group = { id, artist, name, tabs: [] }))
    if (kind === 'video') {
      if (!group.video || byName(file.name, group.video.name) < 0) group.video = file
    } else if (kind) {
      group.tabs.push(file)
    } else {
      group.youtube = file
    }
  }
  for (const group of groups.values()) group.tabs.sort((a, b) => byName(a.name, b.name))
  return [...groups.values()].sort(bySong)
}

export function parseYoutubeUrl(text: string): string | undefined {
  return text.match(/https?:\/\/\S+/)?.[0]
}

export function toStoredFile(file: File): StoredFile {
  return { name: file.name, size: file.size, lastModified: file.lastModified, type: file.type }
}

// Un fichier est recopié s'il est nouveau ou si sa taille ou sa date ont changé.
export function needsCopy(old: StoredFile | undefined, file: StoredFile): boolean {
  return !old || old.size !== file.size || old.lastModified !== file.lastModified
}

export function sameContent(old: Song, files: StoredFile[], youtubeUrl: string | undefined): boolean {
  return (
    old.youtubeUrl === youtubeUrl &&
    old.files.length === files.length &&
    files.every((f, i) => old.files[i].name === f.name && !needsCopy(old.files[i], f))
  )
}

// Ce qu'un import doit faire pour un morceau : fichiers à copier, fichiers retirés du dossier à supprimer.
export function planImport(group: SongGroup, old: Song | undefined, youtubeUrl: string | undefined) {
  const all = group.video ? [...group.tabs, group.video] : group.tabs
  const unchanged = !!old && sameContent(old, all.map(toStoredFile), youtubeUrl)
  const toCopy = all.filter((f) => needsCopy(old?.files.find((o) => o.name === f.name), toStoredFile(f)))
  const stale = old?.files.filter((o) => !all.some((f) => f.name === o.name)).map((o) => o.name) ?? []
  return { all, unchanged, toCopy, stale }
}

// Morceau enregistré après un import : les fichiers viennent du dossier, les repères et réglages posés dans
// l'appli restent, sauf les réglages des fichiers disparus. `old` peut aussi être une entrée de sauvegarde.
export function importedSong(group: SongGroup, old: Partial<Song> | undefined, files: StoredFile[], youtubeUrl: string | undefined): Song {
  const { id, artist, name } = group
  const kept = new Set(files.map((f) => f.name))
  if (youtubeUrl) kept.add(youtubeSettingsKey)
  const settings = old?.settings && Object.fromEntries(Object.entries(old.settings).filter(([file]) => kept.has(file)))
  return { id, artist, name, files, youtubeUrl, importedAt: Date.now(), markers: old?.markers, split: old?.split, tab: old?.tab && kept.has(old.tab) ? old.tab : undefined, settings, metronome: old?.metronome, status: old?.status, playedAt: old?.playedAt, box: old?.box, statusAt: old?.statusAt, practice: old?.practice }
}

// État de travail : le rond de la liste passe à l'état suivant à chaque toucher.
export type Status = Song['status']
export type StatusFilter = 'all' | 'todo' | 'learning' | 'done' | 'later'
export const statusLabel = (status: Status) => (status === 'done' ? 'Terminé' : status === 'later' ? 'Plus tard' : status === 'learning' ? 'En cours' : 'À travailler')
export const nextStatus = (status: Status): Status => (status === undefined ? 'learning' : status === 'learning' ? 'done' : status === 'done' ? 'later' : undefined)

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

// Recherche dans l'artiste ou le nom, sans tenir compte des majuscules ni des accents, puis filtre d'état.
export function filterSongs(songs: Song[], query: string, filter: StatusFilter): Song[] {
  const q = fold(query.trim())
  return songs.filter(
    (s) => (filter === 'all' || (s.status ?? 'todo') === filter) && (fold(s.artist).includes(q) || fold(s.name).includes(q)),
  )
}

export const youtubeSettingsKey = 'youtube.txt'

export function describeSong(song: Song): string {
  const count = (kind: FileKind) => song.files.filter((f) => fileKind(f.name) === kind).length
  const parts = [
    count('gp') && `${count('gp')} Guitar Pro`,
    count('pdf') && `${count('pdf')} PDF`,
    count('video') && 'Vidéo',
    song.youtubeUrl && 'YouTube',
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : 'Aucune tablature ni vidéo'
}

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

const sizeUnits = ['octets', 'Ko', 'Mo', 'Go', 'To']

export function formatBytes(bytes: number): string {
  let i = 0
  while (bytes >= 1000 && i < sizeUnits.length - 1) {
    bytes /= 1000
    i++
  }
  return `${new Intl.NumberFormat('fr', { maximumFractionDigits: i < 2 ? 0 : 1 }).format(bytes)} ${sizeUnits[i]}`
}

export function importSummary(added: number, updated: number, removed: number, cancelled: boolean): string {
  const gone = removed ? plural(removed, 'retiré', 'retirés') : ''
  if (cancelled) return `Import annulé. ${[plural(added + updated, 'morceau importé', 'morceaux importés'), gone].filter(Boolean).join(', ')}.`
  const parts = [
    added && plural(added, 'morceau ajouté', 'morceaux ajoutés'),
    updated && (added ? `${updated} mis à jour` : plural(updated, 'morceau mis à jour', 'morceaux mis à jour')),
    removed && (added || updated ? gone : plural(removed, 'morceau retiré', 'morceaux retirés')),
  ].filter(Boolean)
  return parts.length ? `${parts.join(', ')}.` : 'Aucun changement.'
}

// Morceaux de la bibliothèque dont le dossier a disparu. Garde « mauvais dossier » : si aucun morceau
// n'est en commun avec le dossier choisi, on ne propose rien (wrongFolder).
export function missingSongs(songs: Song[], groups: SongGroup[]) {
  const ids = new Set(groups.map((g) => g.id))
  const missing = songs.filter((s) => !ids.has(s.id))
  const wrongFolder = missing.length > 0 && missing.length === songs.length
  return { missing: wrongFolder ? [] : missing, wrongFolder }
}

export const songLabel = (song: Pick<Song, 'artist' | 'name'>) => `${song.artist || 'Sans artiste'} — ${song.name}`

// Écran du morceau

const kindLabel = (name: string) => (fileKind(name) === 'pdf' ? 'PDF' : 'Guitar Pro')

// Nom court d'une tablature pour le sélecteur : « Hotel California - solo.pdf » → « Solo »,
// « Hotel California.gp » → « Guitar Pro ». Deux noms identiques reçoivent leur type, sinon le nom du fichier.
export function tabLabels(songName: string, names: string[]): string[] {
  const song = songName.normalize('NFC').toLocaleLowerCase('fr')
  const labels = names.map((name) => {
    let base = name.normalize('NFC')
    base = base.slice(0, base.lastIndexOf('.'))
    const rest = base.slice(song.length)
    if (base.toLocaleLowerCase('fr').startsWith(song) && /^($|[\s\-–_])/.test(rest)) base = rest
    base = base.replace(/^[\s\-–_]+/, '').trim()
    return base ? base[0].toLocaleUpperCase('fr') + base.slice(1) : kindLabel(name)
  })
  const isDuplicate = (list: string[], label: string) => list.indexOf(label) !== list.lastIndexOf(label)
  const typed = labels.map((label, i) => (isDuplicate(labels, label) ? `${label} (${kindLabel(names[i])})` : label))
  return typed.map((label, i) => (isDuplicate(typed, label) ? names[i] : label))
}

export const songHash = (id: string) => `#morceau=${encodeURIComponent(id)}`

// null : la liste des morceaux.
export function songIdFromHash(hash: string): string | null {
  if (!hash.startsWith('#morceau=')) return null
  try {
    return decodeURIComponent(hash.slice('#morceau='.length))
  } catch {
    return '' // adresse abîmée : traitée comme un morceau inconnu
  }
}

// Séparateur : part du premier panneau en %, chaque panneau garde au moins 25 %.
export const minSplit = 25
export const maxSplit = 75
export const clampSplit = (value: number) => Math.min(maxSplit, Math.max(minSplit, Math.round(value)))

// Nouvelle position après une touche, undefined si la touche ne concerne pas le séparateur.
export function keySplit(key: string, value: number, fallback: number): number | undefined {
  if (key === 'ArrowLeft' || key === 'ArrowUp') return clampSplit(value - 5)
  if (key === 'ArrowRight' || key === 'ArrowDown') return clampSplit(value + 5)
  if (key === 'Home') return minSplit
  if (key === 'End') return maxSplit
  if (key === 'Enter') return fallback
}

// Initiales d'un nom pour le monogramme : « Sultans of Swing » → « SS », sinon la première lettre.
export function monogram(name: string): string {
  const initials = name.split(/\s+/).filter((w) => /^[\p{Lu}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w][0])
  return initials.length ? initials.join('') : ([...name.trim()][0] ?? '').toLocaleUpperCase('fr')
}

// Teinte du monogramme (0 à 3) : la même pour tous les morceaux d'un artiste.
export const tintIndex = (artist: string) => [...artist].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % 4

// Aperçu au survol
export type Source = { file: string; start: number } | { youtube: string; start: number }

// Point A enregistré pour ce lecteur, s'il est positif, sinon 0.
const loopStart = (song: Song, key: string) => {
  const a = (song.settings?.[key] as { loop?: { a?: unknown } } | undefined)?.loop?.a
  return typeof a === 'number' && a > 0 ? a : 0
}

// Source de l'aperçu : le fichier vidéo d'abord (local, toujours disponible), sinon YouTube si en ligne.
export function previewSource(song: Song, online: boolean): Source | undefined {
  const video = song.files.find((f) => fileKind(f.name) === 'video')
  if (video) return { file: video.name, start: loopStart(song, video.name) }
  const id = online && song.youtubeUrl ? parseYouTube(song.youtubeUrl)?.id : undefined
  if (id) return { youtube: id, start: Math.round(loopStart(song, youtubeSettingsKey)) }
}

export type Box = { top: number; right: number; bottom: number; left: number }

// Position de la bulle : centrée sur la carte, au-dessus si la place le permet sous la barre (64 px), sinon
// en dessous, toujours ramenée dans l'écran (marges --page-x + zones sûres).
export function placeBubble(card: Box, width: number, height: number, gap: number, view: { width: number; height: number }, inset: Box, pageX: number) {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
  const barBottom = 64 + inset.top
  const above = card.top - gap - height
  const top = above >= barBottom ? above : card.bottom + gap
  return {
    left: clamp((card.left + card.right - width) / 2, pageX + inset.left, view.width - pageX - inset.right - width),
    top: clamp(top, barBottom, view.height - pageX - inset.bottom - height),
  }
}

// Répétition espacée (fiche maitrise) : « maîtrisé » monte d'une boîte, « à revoir » retombe en boîte 0.
const boxDays = [3, 7, 14, 30, 60]
const boxLabels = ['3 jours', '1 semaine', '2 semaines', '1 mois', '2 mois']
const boxOf = (song: Song) => (typeof song.box === 'number' && boxDays[song.box] ? song.box : 1) // déjà rejoué sans note : 1 semaine
export const nextBox = (box: number | undefined, again: boolean) => (again ? 0 : Math.min((box ?? 0) + 1, boxDays.length - 1))
// Temps écoulé depuis la lecture ÷ intervalle de la boîte : 1 ou plus, l'échéance est passée.
export const lateness = (song: Song, now: number) =>
  song.playedAt === undefined ? Infinity : (now - song.playedAt) / (boxDays[boxOf(song)] * 86_400_000)
export const dueLabel = (song: Song) => `Revient dans ${boxLabels[boxOf(song)]}`

// Plan de travail « À rejouer » : trois morceaux terminés, les plus en retard sur leur échéance d'abord.
export interface ReplayPlan {
  ids: string[]
  drawnAt: number // une ligne est cochée si playedAt >= drawnAt
  skipped: string[] // écartés par « Autre morceau » depuis le tirage
}

export const replaySize = 3

// Jamais rejoués d'abord (ordre de la bibliothèque), puis le retard relatif décroissant.
export function replayOrder(songs: Song[], now = Date.now()) {
  const late = (s: Song) => lateness(s, now)
  return songs.filter((s) => s.status === 'done').sort((a, b) => (late(a) === late(b) ? 0 : late(b) - late(a)) || bySong(a, b))
}

// Plan lu depuis localStorage ou la synchro : null s'il n'a pas la bonne forme.
export function readReplayPlan(value: unknown): ReplayPlan | null {
  const plan = value as ReplayPlan | null
  return Array.isArray(plan?.ids) && typeof plan.drawnAt === 'number' && Array.isArray(plan.skipped) ? plan : null
}

export const drawReplay = (songs: Song[], now: number): ReplayPlan => ({
  ids: replayOrder(songs, now).slice(0, replaySize).map((s) => s.id),
  drawnAt: now,
  skipped: [],
})

export const isReplayed = (song: Song, plan: ReplayPlan) => (song.playedAt ?? -Infinity) >= plan.drawnAt

// Lignes affichées : les morceaux du plan encore terminés, à leur place ; les trous et la fin sont complétés
// par la rotation, les morceaux écartés en dernier.
export function replayList(songs: Song[], plan: ReplayPlan): Song[] {
  const order = replayOrder(songs)
  const kept = plan.ids.map((id) => order.find((s) => s.id === id))
  const rest = order.filter((s) => !kept.includes(s))
  const extra = [...rest.filter((s) => !plan.skipped.includes(s.id)), ...rest.filter((s) => plan.skipped.includes(s.id))]
  const list = kept.flatMap((s) => s ?? extra.shift() ?? [])
  while (list.length < replaySize && extra.length) list.push(extra.shift()!)
  return list
}

// « Autre morceau » sur la ligne index : le premier de la rotation ni affiché ni écarté, sinon les écartés dans l'ordre.
export function replaceInPlan(songs: Song[], plan: ReplayPlan, index: number): ReplayPlan {
  const list = replayList(songs, plan)
  const order = replayOrder(songs).filter((s) => !list.includes(s))
  const next = order.find((s) => !plan.skipped.includes(s.id)) ?? plan.skipped.map((id) => order.find((s) => s.id === id)).find(Boolean)
  if (!next) return plan
  const ids = list.map((s, i) => (i === index ? next.id : s.id))
  return { ...plan, ids, skipped: [...plan.skipped.filter((id) => id !== next.id), list[index].id] }
}

// Durée depuis la dernière lecture, en jours calendaires locaux.
export function playedLabel(playedAt: number | undefined, now: number): string {
  if (playedAt === undefined) return 'Jamais rejoué'
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0)
  const days = Math.round((day(now) - day(playedAt)) / 86_400_000) // arrondi : jours de 23 ou 25 h
  if (days <= 0) return 'Joué aujourd’hui'
  if (days === 1) return 'Joué hier'
  if (days < 14) return `Joué il y a ${days} jours`
  if (days < 60) return `Joué il y a ${Math.floor(days / 7)} semaines`
  if (days < 365) return `Joué il y a ${Math.floor(days / 30)} mois`
  return 'Joué il y a plus d’un an'
}

// Sauvegarde des réglages dans un fichier JSON (jamais les fichiers des morceaux), et sa lecture à l'import.
import { readReplayPlan, type ReplayPlan, type Song } from './library.ts'
import { readGuitars, type Guitar } from './guitars.ts'

export const backupFields = ['status', 'playedAt', 'box', 'markers', 'split', 'tab', 'settings', 'metronome', 'statusAt', 'practice'] as const
export type SongSettings = Partial<Pick<Song, (typeof backupFields)[number]>>
export type Backup = Record<string, SongSettings>

export const backupFileName = 'GuitarTabApp - sauvegarde.json'

// Seuls les champs présents ; un morceau sans réglage est écrit vide, pour qu'un retour à « À travailler » soit transmis.
// Les guitares n'existent que dans le navigateur : elles sont écrites telles quelles (clé absente s'il n'y en a pas).
export function buildBackup(songs: Song[], guitars: Guitar[] = [], savedAt = new Date()): string {
  const entries = songs.map((song) => [song.id, Object.fromEntries(backupFields.filter((field) => song[field] !== undefined).map((field) => [field, song[field]]))])
  return JSON.stringify({ app: 'GuitarTabApp', version: 1, savedAt: savedAt.toISOString(), songs: Object.fromEntries(entries), ...(guitars.length && { guitars }) })
}

// Lève une erreur si le fichier n'est pas une sauvegarde lisible de cette version.
// `plan` (plan de travail) n'existe que dans le fichier de la synchro.
export function parseBackup(text: string): { songs: Backup; guitars: Guitar[]; plan: ReplayPlan | null } {
  const data = JSON.parse(text)
  if (data?.app !== 'GuitarTabApp' || data.version !== 1 || typeof data.songs !== 'object' || !data.songs || Array.isArray(data.songs)) {
    throw new Error('sauvegarde inconnue')
  }
  const isObject = (value: unknown) => typeof value === 'object' && value !== null
  const entries = Object.entries(data.songs as Record<string, unknown>).flatMap(([id, settings]) => {
    if (!isObject(settings) || Array.isArray(settings)) return []
    const { markers, ...rest } = settings as SongSettings
    return [[id, Array.isArray(markers) ? { ...rest, markers } : rest]]
  })
  return { songs: Object.fromEntries(entries), guitars: readGuitars(data.guitars), plan: readReplayPlan(data.plan) }
}

// Le fichier GuitarTabApp*.json le plus récent posé à la racine du dossier choisi.
export function latestBackupFile(files: File[]): File | undefined {
  return files
    .filter((f) => f.webkitRelativePath.split('/').length === 2 && /^GuitarTabApp.*\.json$/i.test(f.name))
    .sort((a, b) => b.lastModified - a.lastModified)[0]
}

// Journal de jeu : le maximum jour par jour, pour ne rien perdre d'une séance faite sur l'autre appareil.
export function mergePractice(a: Record<string, number> | undefined, b: Record<string, number> | undefined) {
  if (!a || !b) return a ?? b
  const merged = { ...a }
  for (const [day, seconds] of Object.entries(b)) merged[day] = Math.max(merged[day] ?? 0, seconds)
  return merged
}

// Morceaux connus dont les réglages changent avec la sauvegarde. Un morceau modifié ici depuis le dernier
// export (skip) ou absent de la sauvegarde n'est pas touché ; un champ absent de la sauvegarde est effacé.
export function applyBackup(songs: Song[], backup: Backup, skip: string[]): Song[] {
  return songs.flatMap((song) => {
    if (skip.includes(song.id) || !Object.hasOwn(backup, song.id)) return []
    const next = { ...song }
    for (const field of backupFields) (next as SongSettings)[field] = backup[song.id][field] as never
    next.practice = mergePractice(song.practice, backup[song.id].practice)
    const same = backupFields.every((f) => JSON.stringify(song[f]) === JSON.stringify(next[f]))
    return same ? [] : [next]
  })
}

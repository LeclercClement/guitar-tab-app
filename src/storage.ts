// Accès au stockage du navigateur : métadonnées des morceaux dans IndexedDB, fichiers dans l'OPFS.
import type { ReplayPlan, Song } from './library.ts'

let database: Promise<IDBDatabase> | undefined

function openDatabase() {
  return (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('guitartabapp', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('songs', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }))
}

// Résout quand la transaction est validée (écriture durable), pas seulement quand la requête aboutit.
async function songsStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const transaction = (await openDatabase()).transaction('songs', mode)
  const request = action(transaction.objectStore('songs'))
  return new Promise<T>((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = transaction.onabort = () => reject(transaction.error)
  })
}

export const loadSongs = () => songsStore('readonly', (store) => store.getAll() as IDBRequest<Song[]>)
export const saveSong = (song: Song) => songsStore('readwrite', (store) => store.put(song))

// Seul chemin d'écriture depuis l'écran du morceau (repères, réglages) : `patch` est fusionné, dans une même
// transaction, avec la version enregistrée la plus récente, puis avec le morceau en mémoire (la liste de l'appli
// le garde à jour sans recharger). Ainsi un enregistrement de repères n'efface pas un réglage, et l'inverse.
export async function updateSong(song: Song, patch: (stored: Song) => Partial<Song>) {
  await songsStore('readwrite', (store) => {
    const request = store.get(song.id)
    request.onsuccess = () => request.result && store.put({ ...request.result, ...patch(request.result) })
    return request
  })
  markUnsaved(song.id) // avant la mise à jour en mémoire : la liste qui se redessine voit déjà le compte à jour
  Object.assign(song, patch(song))
}

// Morceaux modifiés depuis la dernière sauvegarde des réglages, gardés dans localStorage.
const unsavedKey = 'unsavedSongs'
export function unsavedIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(unsavedKey) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}
export const unsavedCount = () => unsavedIds().length
export const clearUnsaved = () => localStorage.removeItem(unsavedKey)
function markUnsaved(id: string) {
  const ids = unsavedIds()
  try {
    if (!ids.includes(id)) localStorage.setItem(unsavedKey, JSON.stringify([...ids, id]))
  } catch {
    // stockage plein ou refusé : seul le compteur est faux, l'enregistrement a réussi
  }
}

// Plan « À rejouer » et dates remplacées, propres à cet appareil (jamais dans la sauvegarde).
const planKey = 'replayPlan'
const previousKey = 'playedPrevious'
const readJson = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // stockage plein ou refusé : le plan sera retiré au prochain lancement
  }
}

export function loadReplayPlan(): ReplayPlan | null {
  const plan = readJson(planKey)
  return Array.isArray(plan?.ids) && typeof plan.drawnAt === 'number' && Array.isArray(plan.skipped) ? plan : null
}
export const saveReplayPlan = (plan: ReplayPlan) => writeJson(planKey, plan)

// Seule écriture de playedAt : une case cochée (maintenant) ou décochée (date précédente remise, ou champ retiré).
export async function setPlayed(song: Song, played: boolean, update = updateSong) {
  const previous: Record<string, number | null> = readJson(previousKey) ?? {}
  const before = song.playedAt ?? null
  const playedAt = played ? Date.now() : (previous[song.id] ?? undefined)
  const saved = { ...previous }
  // Écrit avant l'enregistrement : cocher puis décocher vite retrouve la date précédente.
  if (played) previous[song.id] = before
  else delete previous[song.id]
  writeJson(previousKey, previous)
  try {
    await update(song, () => ({ playedAt }))
  } catch (error) {
    writeJson(previousKey, saved)
    throw error
  }
  return playedAt
}

type SongPath = Pick<Song, 'artist' | 'name'>

// Un répertoire OPFS par artiste, puis un par morceau. Les noms viennent du système de fichiers ;
// « .sans-artiste » ne peut pas être un vrai artiste, car groupFiles ignore les dossiers cachés.
const songDirs = (song: SongPath) => [song.artist || '.sans-artiste', song.name]

let worker: Worker | undefined

// Copie un fichier dans le répertoire du morceau ; onProgress reçoit les octets déjà écrits.
// En cas d'échec, l'erreur a le nom de l'erreur d'origine (ex. « QuotaExceededError »).
export function copyFile(song: SongPath, file: File, onProgress: (written: number) => void) {
  worker ??= new Worker(new URL('./opfsWorker.ts', import.meta.url), { type: 'module' })
  const current = worker
  return new Promise<void>((resolve, reject) => {
    current.onmessage = ({ data }) => {
      if (data.error) reject(new DOMException(data.error, data.error))
      else if (data.done) resolve()
      else onProgress(data.written)
    }
    current.onerror = (event) => reject(new DOMException(event.message, 'Error'))
    current.postMessage({ dirs: songDirs(song), file })
  })
}

export async function removeFiles(song: SongPath, names: string[]) {
  const [artist, name] = songDirs(song)
  const folder = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(artist)).getDirectoryHandle(name)
  for (const name of names) await folder.removeEntry(name).catch(() => {})
}

// Retire un morceau : son dossier OPFS (et celui de l'artiste s'il devient vide), puis son entrée IndexedDB.
export async function removeSong(song: Song) {
  const [artist, name] = songDirs(song)
  const root = await navigator.storage.getDirectory()
  const ignoreNotFound = (e: DOMException) => {
    if (e.name !== 'NotFoundError') throw e
  }
  const folder = await root.getDirectoryHandle(artist).catch(ignoreNotFound)
  await folder?.removeEntry(name, { recursive: true }).catch(ignoreNotFound)
  await root.removeEntry(artist).catch(() => {}) // échoue tant que le dossier n'est pas vide
  await songsStore('readwrite', (store) => store.delete(song.id))
}

export async function clearAll() {
  const root = await navigator.storage.getDirectory()
  const names = []
  for await (const name of root.keys()) names.push(name) // supprimer pendant l'itération en sauterait
  for (const name of names) await root.removeEntry(name, { recursive: true })
  await songsStore('readwrite', (store) => store.clear())
}

// Fichier d'un morceau tel qu'il a été copié dans l'OPFS ; rejette (NotFoundError) s'il n'y est pas.
export async function readSongFile(song: SongPath, name: string): Promise<File> {
  let folder = await navigator.storage.getDirectory()
  for (const dir of songDirs(song)) folder = await folder.getDirectoryHandle(dir)
  return (await folder.getFileHandle(name)).getFile()
}

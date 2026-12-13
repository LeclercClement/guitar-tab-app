// Accès au stockage du navigateur : métadonnées des morceaux dans IndexedDB, fichiers dans l'OPFS.
import { nextBox, readReplayPlan, type ReplayPlan, type Song } from './library.ts'
import type { Guitar } from './guitars.ts'

let database: Promise<IDBDatabase> | undefined

function openDatabase() {
  return (database ??= new Promise((resolve, reject) => {
    // Version 2 : ajoute la table des guitares ; les tables existantes ne sont pas touchées.
    const request = indexedDB.open('guitartabapp', 2)
    request.onupgradeneeded = () => {
      for (const name of ['songs', 'guitars']) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => {
      // Une nouvelle version de l'appli ouvre la base : on la lui laisse, la prochaine écriture la rouvrira.
      request.result.onversionchange = () => {
        request.result.close()
        database = undefined
      }
      resolve(request.result)
    }
    request.onblocked = () => reject(new Error('Fermez les autres onglets de l’appli, puis rechargez la page'))
    request.onerror = () => reject(request.error)
  }))
}

// Résout quand la transaction est validée (écriture durable), pas seulement quand la requête aboutit.
async function inStore<T>(name: 'songs' | 'guitars', mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const transaction = (await openDatabase()).transaction(name, mode)
  const request = action(transaction.objectStore(name))
  return new Promise<T>((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = transaction.onabort = () => reject(transaction.error)
  })
}
const songsStore = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => inStore('songs', mode, action)

export const loadSongs = () => songsStore('readonly', (store) => store.getAll() as IDBRequest<Song[]>)
export const saveSong = (song: Song) => songsStore('readwrite', (store) => store.put(song))

// Guitares : jamais dans le dossier importé, seulement ici et dans la sauvegarde.
export const loadGuitars = () => inStore('guitars', 'readonly', (store) => store.getAll() as IDBRequest<Guitar[]>)
export const saveGuitar = (guitar: Guitar) => inStore('guitars', 'readwrite', (store) => store.put(guitar))
// Écritures faites par Clément : comptées dans le rappel de sauvegarde (la restauration passe par saveGuitar).
export async function writeGuitar(guitar: Guitar) {
  await saveGuitar(guitar)
  markUnsaved(guitar.id, unsavedGuitarsKey)
}
// `mark` à false : suppression venue de la synchro, qui ne doit pas être renvoyée.
export async function deleteGuitar(id: string, mark = true) {
  await inStore('guitars', 'readwrite', (store) => store.delete(id))
  if (mark) markUnsaved(id, unsavedGuitarsKey)
}

// Seul chemin d'écriture depuis l'écran du morceau (repères, réglages) : `patch` est fusionné, dans une même
// transaction, avec la version enregistrée la plus récente, puis avec le morceau en mémoire (la liste de l'appli
// le garde à jour sans recharger). Ainsi un enregistrement de repères n'efface pas un réglage, et l'inverse.
// `quiet` : journal de jeu, envoyé par la synchro et la sauvegarde suivante sans faire venir le rappel de sauvegarde.
export async function updateSong(song: Song, patch: (stored: Song) => Partial<Song>, quiet = false) {
  await songsStore('readwrite', (store) => {
    const request = store.get(song.id)
    request.onsuccess = () => request.result && store.put({ ...request.result, ...patch(request.result) })
    return request
  })
  markUnsaved(song.id, quiet ? unsavedPracticeKey : unsavedKey) // avant la mise à jour en mémoire : la liste qui se redessine voit déjà le compte à jour
  Object.assign(song, patch(song))
}

// Réglages reçus par la synchro : seuls ces champs changent (jamais les fichiers), lus et écrits dans une même
// transaction, sans marquer le morceau comme modifié ici.
export const patchSong = (id: string, fields: Partial<Song>) =>
  songsStore('readwrite', (store) => {
    const request = store.get(id)
    request.onsuccess = () => request.result && store.put({ ...request.result, ...fields })
    return request
  })

// Morceaux et guitares modifiés depuis la dernière sauvegarde des réglages (ou la dernière synchro), gardés dans localStorage.
export const unsavedKey = 'unsavedSongs'
export const unsavedGuitarsKey = 'unsavedGuitars'
export const unsavedPracticeKey = 'unsavedPractice' // morceaux dont seul le journal de jeu a changé
export const unsavedPlanKey = 'unsyncedPlan' // « 1 » : plan de travail changé ici depuis la dernière synchro

// Prévenu à chaque modification faite ici (morceau, guitare, plan) : la synchro s'en sert.
let onLocalChange: ((key: string, id: string) => void) | undefined
export const watchLocalChanges = (listener: typeof onLocalChange) => (onLocalChange = listener)
export function unsavedIds(key = unsavedKey): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}
export const unsavedGuitarIds = () => unsavedIds(unsavedGuitarsKey)
export const unsavedCount = () => unsavedIds().length
// « Tout effacer » ne vide que les morceaux ; une sauvegarde vide aussi les guitares.
export const clearUnsaved = (withGuitars = false) => {
  localStorage.removeItem(unsavedKey)
  localStorage.removeItem(unsavedPracticeKey)
  if (withGuitars) localStorage.removeItem(unsavedGuitarsKey)
}
// Retire seulement ces ids (ceux qui viennent d'être envoyés par la synchro).
export function forgetUnsaved(ids: string[], key: string) {
  writeJson(key, unsavedIds(key).filter((id) => !ids.includes(id)))
}
function markUnsaved(id: string, key = unsavedKey) {
  const ids = unsavedIds(key)
  try {
    if (!ids.includes(id)) localStorage.setItem(key, JSON.stringify([...ids, id]))
  } catch {
    // stockage plein ou refusé : seul le compteur est faux, l'enregistrement a réussi
  }
  onLocalChange?.(key, id)
}

// Plan « À rejouer » (synchronisé, pas dans la sauvegarde manuelle) et dates remplacées (propres à cet appareil).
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

export const loadReplayPlan = () => readReplayPlan(readJson(planKey))
// `mark` à false : plan reçu par la synchro.
export function saveReplayPlan(plan: ReplayPlan, mark = true) {
  writeJson(planKey, plan)
  if (!mark) return
  writeJson(unsavedPlanKey, 1)
  onLocalChange?.(unsavedPlanKey, '')
}

// Seules écritures de playedAt et box : une case cochée (maintenant, boîte suivante), décochée (valeurs d'avant
// remises, ou champs retirés), ou « À revoir » basculé sur une case cochée.
type Played = Pick<Song, 'playedAt' | 'box'>
type Previous = { at: number | null; box: number | null }
const readPrevious = (): Record<string, Previous | number | null> => readJson(previousKey) ?? {}
// Entrée d'avant la répétition espacée : la date seule.
const previousOf = (entry: Previous | number | null, song: Song): Previous =>
  entry !== null && typeof entry === 'object' ? entry : { at: entry, box: song.box ?? null }

async function writePlayed(song: Song, played: Played, previous: Record<string, Previous | number | null>, update: typeof updateSong) {
  const saved = readPrevious()
  // Écrit avant l'enregistrement : cocher puis décocher vite retrouve les valeurs d'avant.
  writeJson(previousKey, previous)
  try {
    await update(song, () => played)
  } catch (error) {
    writeJson(previousKey, saved)
    throw error
  }
  return played
}

export function setPlayed(song: Song, played: boolean, update = updateSong) {
  const previous = readPrevious()
  if (played) {
    previous[song.id] = { at: song.playedAt ?? null, box: song.box ?? null }
    return writePlayed(song, { playedAt: Date.now(), box: nextBox(song.box, false) }, previous, update)
  }
  const before = song.id in previous ? previousOf(previous[song.id], song) : { at: null, box: null }
  delete previous[song.id]
  return writePlayed(song, { playedAt: before.at ?? undefined, box: before.box ?? undefined }, previous, update)
}

// « À revoir » sur une case cochée : boîte 0, ou de nouveau la boîte suivant celle d'avant.
export function setAgain(song: Song, again: boolean, update = updateSong) {
  const previous = readPrevious()
  const before = song.id in previous ? previousOf(previous[song.id], song) : { at: null, box: null }
  return writePlayed(song, { playedAt: song.playedAt, box: nextBox(before.box ?? undefined, again) }, previous, update)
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

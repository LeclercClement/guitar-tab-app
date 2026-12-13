// Synchro automatique des réglages entre appareils dans un gist GitHub secret : même contenu que la sauvegarde,
// plus le plan de travail. Les fichiers des morceaux ne quittent jamais l'appareil.
import { applyBackup, backupFields, buildBackup, mergePractice, parseBackup, type Backup } from './backup.ts'
import { applyGuitarBackup, type Guitar } from './guitars.ts'
import type { ReplayPlan, Song } from './library.ts'
import {
  deleteGuitar,
  forgetUnsaved,
  loadGuitars,
  loadReplayPlan,
  loadSongs,
  patchSong,
  saveGuitar,
  saveReplayPlan,
  unsavedGuitarsKey,
  unsavedIds,
  unsavedKey,
  unsavedPlanKey,
  unsavedPracticeKey,
  watchLocalChanges,
} from './storage.ts'

export const gistFileName = 'GuitarTabApp - synchro.json'
const gistDescription = 'GuitarTabApp : réglages synchronisés entre appareils'
const tokenKey = 'syncToken'
const gistKey = 'syncGistId'
const syncedAtKey = 'syncedAt' // absent : première synchro de cet appareil
const delay = 5000 // après la dernière modification

export interface Remote {
  songs: Backup
  guitars: Guitar[]
  plan: ReplayPlan | null
}
export interface Local {
  localSongs: Song[]
  guitars: Guitar[]
  plan: ReplayPlan | null
  dirtySongs: string[]
  dirtyGuitars: string[]
  planDirty: boolean
  first: boolean
}

// Fusion. Ce qui a été modifié ici depuis la dernière synchro gagne ; pour le reste, le gist gagne.
// Une guitare absente du gist et pas modifiée ici a été supprimée ailleurs (sauf à la première synchro : on additionne).
// Plan de travail : celui d'ici s'il a changé et n'est pas plus ancien que celui du gist.
export function mergeSync(local: Local, remote: Remote | null) {
  const songs = remote ? applyBackup(local.localSongs, remote.songs, local.dirtySongs) : []
  const guitars = remote ? applyGuitarBackup(local.guitars, remote.guitars, local.dirtyGuitars) : []
  const inRemote = new Set(remote?.guitars.map((g) => g.id))
  const deletedGuitars = remote && !local.first ? local.guitars.filter((g) => !inRemote.has(g.id) && !local.dirtyGuitars.includes(g.id)).map((g) => g.id) : []
  const keepPlan = !remote?.plan || (local.planDirty && !!local.plan && local.plan.drawnAt >= remote.plan.drawnAt)
  const plan = keepPlan ? local.plan : remote!.plan
  const planChanged = !keepPlan && JSON.stringify(plan) !== JSON.stringify(local.plan)

  const changedSongs = new Map(songs.map((s) => [s.id, s]))
  const changedGuitars = new Map(guitars.map((g) => [g.id, g]))
  const allGuitars = [
    ...local.guitars.filter((g) => !deletedGuitars.includes(g.id)).map((g) => changedGuitars.get(g.id) ?? g),
    ...guitars.filter((g) => !local.guitars.some((l) => l.id === g.id)),
  ]
  const data = JSON.parse(buildBackup(local.localSongs.map((s) => changedSongs.get(s.id) ?? s), allGuitars))
  for (const [id, entry] of Object.entries(data.songs as Backup)) entry.practice = mergePractice(remote?.songs[id]?.practice, entry.practice)
  data.songs = { ...remote?.songs, ...data.songs } // garde les morceaux que cet appareil n'a pas importés
  if (plan) data.plan = plan
  const upload = JSON.stringify(data)
  const same = !!remote && JSON.stringify(remote) === JSON.stringify(parseBackup(upload))
  return { songs, guitars, deletedGuitars, plan: planChanged ? plan : null, upload: same ? null : upload }
}

export type SyncStatus = 'off' | 'syncing' | 'ok' | 'offline' | 'token' | 'error'

let status: SyncStatus = localStorage.getItem(tokenKey) ? 'ok' : 'off'
const listeners = new Set<() => void>()
const setStatus = (next: SyncStatus) => {
  status = next
  listeners.forEach((l) => l())
}
export const syncStatus = () => status
export const syncedAt = () => Number(localStorage.getItem(syncedAtKey)) || null
export function subscribeSync(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

class HttpError extends Error {
  status: number
  constructor(status: number) {
    super(`GitHub a répondu ${status}`)
    this.status = status
  }
}

async function api(token: string, path: string, init: RequestInit = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  if (!response.ok) throw new HttpError(response.status)
  return response.json()
}

type GistFile = { content?: string; truncated?: boolean; raw_url?: string }
type Gist = { id: string; files: Record<string, GistFile | undefined> }

// Contenu du fichier de synchro, ou null si le gist ne l'a pas (encore).
async function readGist(token: string, id: string): Promise<string | null> {
  const file = ((await api(token, `/gists/${id}`)) as Gist).files[gistFileName]
  if (!file) return null
  if (!file.truncated) return file.content ?? null
  return (await fetch(file.raw_url!, { cache: 'no-store' })).text() // au-delà de 1 Mo seulement
}

// Le gist créé par un autre appareil, retrouvé par son nom de fichier.
async function findGist(token: string): Promise<string | null> {
  const gists = (await api(token, '/gists?per_page=100')) as Gist[]
  return gists.find((g) => gistFileName in g.files)?.id ?? null
}

let running: Promise<void> | undefined
let again = false
let blocked = false
let timer: ReturnType<typeof setTimeout> | undefined
let touched: Set<string> | undefined // modifications faites pendant une synchro : gardées pour la suivante
let onApplied: (() => void) | undefined

export function syncNow(): Promise<void> {
  clearTimeout(timer)
  timer = undefined
  if (!localStorage.getItem(tokenKey) || blocked) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = run().finally(() => {
    running = undefined
    if (again) {
      again = false
      syncNow()
    }
  })
  return running
}

async function run() {
  setStatus('syncing')
  const seen = (touched = new Set())
  const token = localStorage.getItem(tokenKey)!
  const stillOn = () => localStorage.getItem(tokenKey) === token // « Désactiver » ou nouveau jeton pendant la synchro
  try {
    let id = localStorage.getItem(gistKey)
    let text: string | null = null
    if (id) {
      try {
        text = await readGist(token, id)
      } catch (error) {
        if ((error as HttpError).status !== 404) throw error
        id = null // gist supprimé : on le recrée
      }
    }
    if (!id && (id = await findGist(token))) text = await readGist(token, id)
    const remote = text === null ? null : parseBackup(text)

    const dirtySongs = [...new Set([...unsavedIds(unsavedKey), ...unsavedIds(unsavedPracticeKey)])]
    const dirtyGuitars = unsavedIds(unsavedGuitarsKey)
    const planDirty = localStorage.getItem(unsavedPlanKey) !== null
    const [localSongs, guitars] = await Promise.all([loadSongs(), loadGuitars()])
    const result = mergeSync(
      { localSongs, guitars, plan: loadReplayPlan(), dirtySongs, dirtyGuitars, planDirty, first: !syncedAt() },
      remote,
    )

    // Un élément modifié ici pendant la synchro n'est pas écrasé (vérifié juste avant chaque écriture).
    const fresh = (key: string, id: string) => !seen.has(`${key}:${id}`)
    const freshSong = (id: string) => fresh(unsavedKey, id) && fresh(unsavedPracticeKey, id)
    if (!stillOn()) return
    const songs = []
    for (const song of result.songs) {
      if (!freshSong(song.id)) continue
      await patchSong(song.id, Object.fromEntries(backupFields.map((field) => [field, song[field]])))
      songs.push(song)
    }
    for (const guitar of result.guitars) if (fresh(unsavedGuitarsKey, guitar.id)) await saveGuitar(guitar)
    for (const guitarId of result.deletedGuitars) if (fresh(unsavedGuitarsKey, guitarId)) await deleteGuitar(guitarId, false)
    const plan = result.plan && fresh(unsavedPlanKey, '') ? result.plan : null
    if (plan) saveReplayPlan(plan, false)

    if (result.upload && stillOn()) {
      const gist = { description: gistDescription, files: { [gistFileName]: { content: result.upload } } }
      if (id) await api(token, `/gists/${id}`, { method: 'PATCH', body: JSON.stringify(gist) })
      else id = ((await api(token, '/gists', { method: 'POST', body: JSON.stringify({ ...gist, public: false }) })) as Gist).id
    }
    if (!stillOn()) return
    localStorage.setItem(gistKey, id!)
    localStorage.setItem(syncedAtKey, String(Date.now()))
    forgetUnsaved(dirtySongs.filter(freshSong), unsavedKey)
    forgetUnsaved(dirtySongs.filter(freshSong), unsavedPracticeKey)
    forgetUnsaved(dirtyGuitars.filter((i) => fresh(unsavedGuitarsKey, i)), unsavedGuitarsKey)
    if (planDirty && fresh(unsavedPlanKey, '')) localStorage.removeItem(unsavedPlanKey)
    setStatus('ok')
    if (songs.length || result.guitars.length || result.deletedGuitars.length || plan) onApplied?.()
  } catch (error) {
    if (!stillOn()) return
    const code = (error as HttpError).status
    setStatus(code === 401 || code === 403 ? 'token' : error instanceof TypeError || !navigator.onLine ? 'offline' : 'error')
  } finally {
    touched = undefined
  }
}

const schedule = (wait = delay) => {
  if (!localStorage.getItem(tokenKey)) return
  clearTimeout(timer)
  timer = setTimeout(syncNow, wait)
}

// À l'ouverture, au retour au premier plan, au retour du réseau, et quelques secondes après chaque modification.
// En arrière-plan, ce qui attend part tout de suite. `applied` est appelé quand des réglages d'ailleurs ont été écrits ici.
export function startSync(applied: () => void) {
  onApplied = applied
  watchLocalChanges((key, id) => {
    touched?.add(`${key}:${id}`)
    schedule()
  })
  const onVisibility = () => (document.visibilityState === 'visible' || timer) && syncNow()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('online', onVisibility)
  syncNow()
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('online', onVisibility)
    watchLocalChanges(undefined)
    clearTimeout(timer)
  }
}

// Pendant un import, la synchro attend (il écrit les morceaux) ; elle repart juste après.
export function blockSync(value: boolean) {
  if (blocked && !value) schedule(0)
  blocked = value
}

// Active la synchro avec ce jeton (ou le remplace), si une synchro réussit avec lui ; sinon le jeton n'est pas gardé.
// Rend l'état obtenu.
export async function enableSync(token: string) {
  const previous = status
  localStorage.setItem(tokenKey, token)
  await syncNow()
  const result = status
  if (result === 'ok') return result
  localStorage.removeItem(tokenKey)
  setStatus(previous === 'token' ? 'token' : 'off')
  return result
}

export function disableSync() {
  for (const key of [tokenKey, gistKey, syncedAtKey]) localStorage.removeItem(key)
  clearTimeout(timer)
  setStatus('off')
}

import { afterEach, expect, test, vi } from 'vitest'
import { buildBackup, parseBackup } from './backup.ts'
import type { Guitar } from './guitars.ts'
import type { ReplayPlan, Song } from './library.ts'
import { enableSync, gistFileName, mergeSync, startSync, syncNow, syncStatus, type Local } from './sync.ts'
import { loadSongs, patchSong } from './storage.ts'

let localChange: ((key: string, id: string) => void) | undefined
let dirty: Record<string, string[]> = {}
vi.mock('./storage.ts', () => ({
  loadSongs: vi.fn(async () => []),
  patchSong: vi.fn(async () => {}),
  loadGuitars: vi.fn(async () => []),
  loadReplayPlan: () => null,
  saveGuitar: vi.fn(async () => {}),
  deleteGuitar: vi.fn(async () => {}),
  saveReplayPlan: vi.fn(),
  forgetUnsaved: (ids: string[], key: string) => (dirty[key] = (dirty[key] ?? []).filter((id) => !ids.includes(id))),
  unsavedIds: (key: string) => dirty[key] ?? [],
  unsavedKey: 'unsavedSongs',
  unsavedGuitarsKey: 'unsavedGuitars',
  unsavedPlanKey: 'unsyncedPlan',
  unsavedPracticeKey: 'unsavedPractice',
  watchLocalChanges: (listener: typeof localChange) => (localChange = listener),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  localStorage.clear()
  dirty = {}
})

const song = (id: string, fields: Partial<Song> = {}): Song => ({ id, artist: '', name: id, files: [], importedAt: 0, ...fields })
const guitar = (id: string): Guitar => ({ id, name: id, kind: 'electric', changes: [] })
const plan = (drawnAt: number, ids = ['a']): ReplayPlan => ({ ids, drawnAt, skipped: [] })
const local = (fields: Partial<Local> = {}): Local => ({ localSongs: [], guitars: [], plan: null, dirtySongs: [], dirtyGuitars: [], planDirty: false, first: false, ...fields })
const remoteOf = (songs: Song[], guitars: Guitar[] = [], replay?: ReplayPlan) => {
  const data = JSON.parse(buildBackup(songs, guitars))
  return parseBackup(JSON.stringify(replay ? { ...data, plan: replay } : data))
}

test('sans gist : rien à appliquer, tout est envoyé', () => {
  const result = mergeSync(local({ localSongs: [song('a', { status: 'done' })], guitars: [guitar('g')], plan: plan(1) }), null)
  expect(result.songs).toEqual([])
  expect(parseBackup(result.upload!)).toEqual({ songs: { a: { status: 'done' } }, guitars: [guitar('g')], plan: plan(1) })
})

test('morceaux : modifié ici gagne, sinon le gist gagne ; les morceaux inconnus ici restent dans le gist', () => {
  const remote = remoteOf([song('a', { status: 'done' }), song('b', { status: 'done' }), song('c', { status: 'learning' })])
  const result = mergeSync(local({ localSongs: [song('a'), song('b', { status: 'later' })], dirtySongs: ['b'] }), remote)
  expect(result.songs).toEqual([song('a', { status: 'done' })])
  expect(parseBackup(result.upload!).songs).toEqual({ a: { status: 'done' }, b: { status: 'later' }, c: { status: 'learning' } })
})

test('journal de jeu : le maximum jour par jour, même pour un morceau modifié ici', () => {
  const remote = remoteOf([song('a', { practice: { '2026-12-12': 600, '2026-12-13': 100 } }), song('b', { practice: { '2026-12-13': 50 } })])
  const result = mergeSync(local({ localSongs: [song('a', { practice: { '2026-12-13': 300 } }), song('b')], dirtySongs: ['a'] }), remote)
  expect(result.songs).toEqual([song('b', { practice: { '2026-12-13': 50 } })])
  expect(parseBackup(result.upload!).songs.a.practice).toEqual({ '2026-12-12': 600, '2026-12-13': 300 })
})

test('guitares : suppressions transmises dans les deux sens, additionnées à la première synchro', () => {
  const remote = remoteOf([], [guitar('ici-supprimee'), guitar('commune')])
  const mine = { guitars: [guitar('commune'), guitar('supprimee-ailleurs')], dirtyGuitars: ['ici-supprimee'] }
  const result = mergeSync(local(mine), remote)
  expect(result.guitars).toEqual([])
  expect(result.deletedGuitars).toEqual(['supprimee-ailleurs'])
  expect(parseBackup(result.upload!).guitars).toEqual([guitar('commune')])

  const first = mergeSync(local({ ...mine, first: true }), remote)
  expect(first.deletedGuitars).toEqual([])
  expect(parseBackup(first.upload!).guitars.map((g) => g.id)).toEqual(['commune', 'supprimee-ailleurs'])
})

test('plan de travail : celui d’ici s’il a changé et n’est pas plus ancien, sinon celui du gist', () => {
  const remote = remoteOf([], [], plan(10, ['b']))
  expect(mergeSync(local({ plan: plan(10), planDirty: true }), remote).plan).toBeNull()
  expect(mergeSync(local({ plan: plan(5), planDirty: true }), remote).plan).toEqual(plan(10, ['b']))
  expect(mergeSync(local({ plan: plan(20) }), remote).plan).toEqual(plan(10, ['b']))
})

test('rien n’est envoyé ni appliqué quand le gist est déjà à jour', () => {
  const remote = remoteOf([song('a', { status: 'done' })], [], plan(1))
  const result = mergeSync(local({ localSongs: [song('a', { status: 'done' })], plan: plan(1) }), remote)
  expect(result.upload).toBeNull()
  expect(result.plan).toBeNull()
})

const reply = (status: number, body: unknown = {}) => Promise.resolve(new Response(JSON.stringify(body), { status }))

test('activation : retrouve le gist d’un autre appareil, sinon le crée', async () => {
  const fetch = vi.fn((url: string, init?: RequestInit) => (url.endsWith('/gists?per_page=100') ? reply(200, []) : reply(201, { id: 'g1', files: {}, init })))
  vi.stubGlobal('fetch', fetch)
  expect(await enableSync('jeton')).toBe('ok')
  const [url, init] = fetch.mock.calls[1]
  expect(url).toBe('https://api.github.com/gists')
  expect(init?.method).toBe('POST')
  expect(JSON.parse(init!.body as string)).toMatchObject({ public: false, files: { [gistFileName]: {} } })
  expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer jeton')
  expect(localStorage.getItem('syncGistId')).toBe('g1')
})

test('activation : un jeton refusé n’est pas gardé', async () => {
  vi.stubGlobal('fetch', vi.fn(() => reply(401)))
  expect(await enableSync('mauvais')).toBe('token')
  expect(localStorage.getItem('syncToken')).toBeNull()
  expect(syncStatus()).toBe('off')
})

const gistReply = (songs: Song[]) => reply(200, { id: 'g1', files: { [gistFileName]: { content: buildBackup(songs) } } })

test('un morceau modifié ici pendant la synchro n’est ni écrasé ni retiré des modifications à envoyer', async () => {
  const stop = startSync(() => {}) // sans jeton : rien ne part, mais les modifications sont suivies
  localStorage.setItem('syncToken', 'jeton')
  localStorage.setItem('syncGistId', 'g1')
  localStorage.setItem('syncedAt', '1')
  dirty.unsavedSongs = ['b']
  vi.mocked(loadSongs).mockImplementation(async () => {
    // Clément change « a » juste après la lecture du gist.
    dirty.unsavedSongs = ['b', 'a']
    localChange?.('unsavedSongs', 'a')
    return [song('a'), song('b', { status: 'later' })]
  })
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (init?.method ? reply(200, {}) : gistReply([song('a', { status: 'done' }), song('b', { status: 'done' })]))))
  await syncNow()
  stop()
  expect(patchSong).not.toHaveBeenCalled()
  expect(dirty.unsavedSongs).toEqual(['a']) // « b » est parti, « a » attend la prochaine synchro
})

test('gist supprimé : retrouvé ou recréé', async () => {
  localStorage.setItem('syncToken', 'jeton')
  localStorage.setItem('syncGistId', 'ancien')
  const fetch = vi.fn((url: string, _init?: RequestInit) => (url.endsWith('/ancien') ? reply(404) : url.endsWith('per_page=100') ? reply(200, []) : reply(201, { id: 'nouveau', files: {} })))
  vi.stubGlobal('fetch', fetch)
  await syncNow()
  expect(fetch.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`)).toEqual([
    'GET https://api.github.com/gists/ancien',
    'GET https://api.github.com/gists?per_page=100',
    'POST https://api.github.com/gists',
  ])
  expect(localStorage.getItem('syncGistId')).toBe('nouveau')
})

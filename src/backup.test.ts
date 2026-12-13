import { expect, test } from 'vitest'
import { applyBackup, buildBackup, latestBackupFile, parseBackup, type Backup } from './backup.ts'
import type { Song } from './library.ts'

const base: Song = { id: 'A/B', artist: 'A', name: 'B', files: [{ name: 'b.pdf', size: 1, lastModified: 1, type: '' }], importedAt: 0 }

test('buildBackup : seuls les réglages présents, sans les fichiers, morceau sans réglage écrit vide', () => {
  const text = buildBackup([{ ...base, status: 'done', tab: 'b.pdf' }, { ...base, id: 'C' }], [], new Date(0))
  expect(JSON.parse(text)).toEqual({
    app: 'GuitarTabApp',
    version: 1,
    savedAt: '1970-01-01T00:00:00.000Z',
    songs: { 'A/B': { status: 'done', tab: 'b.pdf' }, C: {} },
  })
  expect(parseBackup(text)).toEqual({ songs: { 'A/B': { status: 'done', tab: 'b.pdf' }, C: {} }, guitars: [], plan: null })
})

test('parseBackup refuse un JSON invalide, une autre appli ou une autre version', () => {
  expect(() => parseBackup('{')).toThrow()
  expect(() => parseBackup('{"app":"Autre","version":1,"songs":{}}')).toThrow()
  expect(() => parseBackup('{"app":"GuitarTabApp","version":2,"songs":{}}')).toThrow()
})

test('latestBackupFile : le plus récent, à la racine seulement', () => {
  const file = (path: string, lastModified: number) => {
    const f = new File(['{}'], path.split('/').pop()!, { lastModified })
    Object.defineProperty(f, 'webkitRelativePath', { value: path })
    return f
  }
  const old = file('Guitare/GuitarTabApp - sauvegarde.json', 1)
  const recent = file('Guitare/GuitarTabApp - sauvegarde-2.json', 2)
  const deep = file('Guitare/A/GuitarTabApp - sauvegarde.json', 3)
  expect(latestBackupFile([old, deep, recent, file('Guitare/notes.json', 4)])).toBe(recent)
  expect(latestBackupFile([deep])).toBeUndefined()
})

test('parseBackup : refuse songs tableau, ignore les entrées non objets et les repères non tableaux', () => {
  expect(() => parseBackup('{"app":"GuitarTabApp","version":1,"songs":[]}')).toThrow()
  const songs = { a: null, b: 3, c: [1], d: { status: 'done', markers: 'x' }, e: { markers: [] } }
  expect(parseBackup(JSON.stringify({ app: 'GuitarTabApp', version: 1, songs })).songs).toEqual({ d: { status: 'done' }, e: { markers: [] } })
})

test('applyBackup : applique aux morceaux connus, sauf non sauvegardés, absents ou identiques', () => {
  const a = { ...base, id: 'a', status: 'learning' } as Song
  const b = { ...base, id: 'b' }
  const c = { ...base, id: 'c', tab: 'x.pdf' }
  const d = { ...base, id: 'd', tab: 'y.pdf' }
  const changed = applyBackup([a, b, c, d, { ...base, id: 'e' }], { a: { status: 'later' }, b: { status: 'later' }, c: {}, d: { tab: 'y.pdf' } } as Backup, ['b'])
  expect(changed.map((s) => [s.id, s.status, s.tab])).toEqual([
    ['a', 'later', undefined],
    ['c', undefined, undefined],
  ])
})

test('buildBackup et parseBackup : guitares écrites et relues, clé absente sans guitare', () => {
  const guitars = [{ id: 'g', name: 'Strat', changes: [{ id: 'c', date: '2026-01-01', brand: 'Elixir', rating: 4 }] }]
  expect(parseBackup(buildBackup([base], guitars)).guitars).toEqual(guitars)
  expect(JSON.parse(buildBackup([base])).guitars).toBeUndefined()
})

import { expect, test } from 'vitest'
import {
  applyGuitarBackup,
  daysBetween,
  guitarsHash,
  guitarsRoute,
  durationLabel,
  nextChange,
  nextLabel,
  readGuitars,
  statsBy,
  summary,
  today,
  unsavedText,
  wornSets,
  type Guitar,
  type StringChange,
} from './guitars.ts'

let n = 0
const change = (date: string, brand = 'Ernie Ball', extra: Partial<StringChange> = {}): StringChange => ({ id: String(n++), date, brand, ...extra })
const guitar = (id: string, changes: StringChange[], extra: Partial<Guitar> = {}): Guitar => ({ id, name: id, changes, ...extra })

test('daysBetween : jours calendaires, changement d’heure compris', () => {
  expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
  expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
  expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  expect(today(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
})

test('wornSets : trié par date, jeu en place exclu, même jour → 0', () => {
  const g = guitar('Strat', [change('2026-03-01'), change('2026-01-01'), change('2026-03-01')])
  expect(wornSets(g).map((s) => s.days)).toEqual([59, 0])
  expect(wornSets(guitar('Vide', []))).toEqual([])
})

test('statsBy : marques regroupées sans casse ni espaces, écriture la plus récente, sans durée en bas', () => {
  const guitars = [
    guitar('A', [change('2026-01-01', 'ernie  ball', { rating: 3 }), change('2026-03-02', 'Elixir'), change('2026-07-01', 'Ernie Ball', { rating: 5 })]),
    guitar('B', [change('2026-02-01', 'Ernie Ball'), change('2026-02-11', "D'Addario")]),
  ]
  expect(statsBy(guitars, (c) => c.brand)).toEqual([
    { label: 'Elixir', count: 1, average: 121, min: 121, max: 121, rating: undefined },
    { label: 'Ernie Ball', count: 3, average: 35, min: 10, max: 60, rating: 4 },
    { label: "D'Addario", count: 1, average: undefined, min: undefined, max: undefined, rating: undefined },
  ])
})

test('nextChange : moyenne de la guitare, sinon moyenne générale, sinon rien', () => {
  const a = guitar('A', [change('2026-01-01'), change('2026-01-31')])
  const b = guitar('B', [change('2026-02-01')])
  expect(nextChange(a, [a, b])).toBe('2026-03-02')
  expect(nextChange(b, [a, b])).toBe('2026-03-03')
  expect(nextChange(b, [b])).toBeUndefined()
  expect(nextLabel('2026-03-03', '2026-02-10')).toBe('Vers le 3 mars')
  expect(nextLabel('2027-01-12', '2026-12-10')).toBe('Vers le 12 janv. 2027')
  expect(nextLabel('2026-03-01', '2026-03-13')).toBe('Prévu il y a 12 jours')
})

test('durationLabel', () => {
  expect([0, 1, 13, 14, 59, 60, 364, 365, 400, 800].map(durationLabel)).toEqual([
    '0 jour',
    '1 jour',
    '13 jours',
    '2 semaines',
    '8 semaines',
    '2 mois',
    '12 mois',
    '1 an',
    '1 an et 1 mois',
    '2 ans et 2 mois',
  ])
  expect(durationLabel(729)).toBe('1 an et 11 mois')
})

test('summary : année en cours, coût seulement s’il y a des prix, prochain changement hors guitares archivées', () => {
  const a = guitar('A', [change('2025-12-01', 'Elixir', { price: 20 }), change('2026-01-01', 'Ernie Ball', { price: 8.5 }), change('2026-02-01')])
  const old = guitar('Vieille', [change('2026-01-01'), change('2026-01-02')], { archived: true })
  const s = summary([a, old], '2026-06-01')
  expect(s).toMatchObject({ year: '2026', count: 4, cost: 8.5, topBrand: 'Ernie Ball' })
  expect(s.next).toEqual({ guitar: a, date: '2026-03-04' })
  expect(summary([guitar('B', [change('2026-01-01')])], '2026-06-01').cost).toBeUndefined()
})

test('unsavedText', () => {
  expect(unsavedText(5, 0)).toBe('5 morceaux ont des réglages non sauvegardés.')
  expect(unsavedText(0, 1)).toBe('1 guitare a des modifications non sauvegardées.')
  expect(unsavedText(5, 2)).toBe('5 morceaux et 2 guitares ont des modifications non sauvegardées.')
})

test('readGuitars et applyGuitarBackup', () => {
  expect(readGuitars(undefined)).toEqual([])
  expect(readGuitars([{ id: 'A', name: 'A', changes: [{ id: '1', brand: 'X', date: '2026-01-01', price: 'cher' }, { id: '2', brand: 'X', date: 'hier' }] }, { id: 'B' }])).toEqual([
    { id: 'A', name: 'A', changes: [{ id: '1', brand: 'X', date: '2026-01-01', price: undefined, rating: undefined }] },
  ])
  const local = [guitar('A', []), guitar('B', []), guitar('Locale', [])]
  const saved = [guitar('A', [change('2026-01-01')]), guitar('B', [change('2026-01-01')]), guitar('Nouvelle', [])]
  expect(applyGuitarBackup(local, saved, ['B']).map((g) => g.id)).toEqual(['A', 'Nouvelle'])
  expect(applyGuitarBackup(local, saved, ['Nouvelle']).map((g) => g.id)).toEqual(['A', 'B']) // supprimée ici : pas remise
  expect(applyGuitarBackup(saved, saved, [])).toEqual([])
})

test('guitarsRoute', () => {
  expect(guitarsRoute('')).toBeNull()
  expect(guitarsRoute('#morceau=A')).toBeNull()
  expect(guitarsRoute(guitarsHash())).toEqual({ id: null })
  expect(guitarsRoute(guitarsHash('a b'))).toEqual({ id: 'a b' })
  expect(guitarsRoute('#guitares/%')).toEqual({ id: null })
})

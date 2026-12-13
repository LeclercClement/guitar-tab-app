import { describe, expect, test } from 'vitest'
import {
  describeSong,
  monogram,
  tintIndex,
  filterSongs,
  nextStatus,
  formatBytes,
  groupFiles,
  importSummary,
  importedSong,
  missingSongs,
  keySplit,
  needsCopy,
  parseYoutubeUrl,
  planImport,
  sameContent,
  songHash,
  songIdFromHash,
  tabLabels,
  type Song,
} from './library.ts'

function file(path: string, size = 1, lastModified = 1) {
  const f = new File([new Uint8Array(size)], path.split('/').pop()!, { lastModified })
  Object.defineProperty(f, 'webkitRelativePath', { value: path })
  return f
}

const names = (files: File[]) => files.map((f) => f.name)

describe('groupFiles', () => {
  test('un morceau complet, rangé par artiste', () => {
    const [song, ...rest] = groupFiles([
      file('Guitare/Eagles/Hotel California/Hotel California.mp4'),
      file('Guitare/Eagles/Hotel California/Hotel California.gp'),
      file('Guitare/Eagles/Hotel California/Hotel California - solo.pdf'),
      file('Guitare/Eagles/Hotel California/youtube.txt'),
    ])
    expect(rest).toEqual([])
    expect(song).toMatchObject({ id: 'Eagles/Hotel California', artist: 'Eagles', name: 'Hotel California' })
    expect(names(song.tabs)).toEqual(['Hotel California - solo.pdf', 'Hotel California.gp'])
    expect(song.video?.name).toBe('Hotel California.mp4')
    expect(song.youtube?.name).toBe('youtube.txt')
  })

  test('plusieurs tablatures triées, première vidéo par ordre alphabétique, extensions sans casse', () => {
    const [song] = groupFiles([
      file('G/X/A/Partie 10.PDF'),
      file('G/X/A/Partie 2.gp5'),
      file('G/X/A/z.MOV'),
      file('G/X/A/b.webm'),
      file('G/X/A/Partie 1.GPX'),
      file('G/X/A/c.m4v'),
    ])
    expect(names(song.tabs)).toEqual(['Partie 1.GPX', 'Partie 2.gp5', 'Partie 10.PDF'])
    expect(song.video?.name).toBe('b.webm')
  })

  test('deux artistes avec un morceau du même nom donnent deux morceaux', () => {
    const songs = groupFiles([file('Guitare/Muse/Intro/a.pdf'), file('Guitare/Cure/Intro/b.pdf')])
    expect(songs.map((s) => s.id)).toEqual(['Cure/Intro', 'Muse/Intro'])
  })

  test('sans dossier artiste : artiste vide, placé après les artistes', () => {
    const songs = groupFiles([file('Guitare/Wish/a.pdf'), file('Guitare/Été/Zoo/b.pdf')])
    expect(songs.map((s) => [s.id, s.artist, s.name])).toEqual([
      ['Été/Zoo', 'Été', 'Zoo'],
      ['Wish', '', 'Wish'],
    ])
  })

  test('ignore le caché, la racine, les dossiers trop profonds et les dossiers sans fichier reconnu', () => {
    const songs = groupFiles([
      file('Guitare/.DS_Store'),
      file('Guitare/notes.pdf'),
      file('Guitare/Pink Floyd/Wish/.cache.pdf'),
      file('Guitare/Pink Floyd/Wish/Anciens/vieux.pdf'),
      file('Guitare/.cache/A/x.pdf'),
      file('Guitare/Pink Floyd/Notes/notes.txt'),
      file('Guitare/Pink Floyd/Wish/w.pdf'),
      file('Guitare/Pink Floyd/Echoes/youtube.txt'),
    ])
    expect(songs.map((s) => s.id)).toEqual(['Pink Floyd/Echoes', 'Pink Floyd/Wish'])
    expect(names(songs[1].tabs)).toEqual(['w.pdf'])
  })

  test('un fichier posé dans un dossier artiste n’est pas un morceau', () => {
    const songs = groupFiles([file('Guitare/Eagles/discographie.pdf'), file('Guitare/Eagles/Hotel California/a.gp')])
    expect(songs.map((s) => s.id)).toEqual(['Eagles/Hotel California'])
  })

  test('un même artiste ou morceau en NFD et en NFC donne un seul morceau', () => {
    const songs = groupFiles([
      file('Guitare/Ze\u0301nith/E\u0301te\u0301/a.pdf'),
      file('Guitare/Z\u00e9nith/\u00c9t\u00e9/b.pdf'),
    ])
    expect(songs).toHaveLength(1)
    expect(songs[0].id).toBe('Z\u00e9nith/\u00c9t\u00e9')
    expect(songs[0].artist).toBe('Z\u00e9nith')
    expect(names(songs[0].tabs)).toEqual(['a.pdf', 'b.pdf'])
  })

  test('aucun morceau', () => {
    expect(groupFiles([file('Guitare/a.pdf')])).toEqual([])
  })
})

test('parseYoutubeUrl garde la première URL http(s)', () => {
  expect(parseYoutubeUrl('Le solo :\nhttps://youtu.be/abc?t=42\nhttp://autre')).toBe('https://youtu.be/abc?t=42')
  expect(parseYoutubeUrl('rien ici')).toBeUndefined()
})

describe('réimport', () => {
  const stored = { name: 'a.pdf', size: 10, lastModified: 5, type: 'application/pdf' }
  const song: Song = { id: 'X/A', artist: 'X', name: 'A', files: [stored], youtubeUrl: 'https://y', importedAt: 0 }

  test('needsCopy : nouveau ou modifié seulement', () => {
    expect(needsCopy(undefined, stored)).toBe(true)
    expect(needsCopy(stored, { ...stored })).toBe(false)
    expect(needsCopy(stored, { ...stored, size: 11 })).toBe(true)
    expect(needsCopy(stored, { ...stored, lastModified: 6 })).toBe(true)
  })

  test('sameContent compare les fichiers et le lien YouTube', () => {
    expect(sameContent(song, [{ ...stored }], 'https://y')).toBe(true)
    expect(sameContent(song, [{ ...stored }], undefined)).toBe(false)
    expect(sameContent(song, [], 'https://y')).toBe(false)
    expect(sameContent(song, [{ ...stored, name: 'b.pdf' }], 'https://y')).toBe(false)
  })
})

describe('planImport', () => {
  const [group] = groupFiles([file('G/X/A/a.pdf', 10, 5), file('G/X/A/v.mp4', 20, 5)])
  const stored = (name: string, size: number) => ({ name, size, lastModified: 5, type: '' })
  const song: Song = { id: 'X/A', artist: 'X', name: 'A', files: [stored('a.pdf', 10), stored('v.mp4', 20)], importedAt: 0 }

  test('rien n’a changé', () => {
    expect(planImport(group, song, undefined)).toMatchObject({ unchanged: true, toCopy: [], stale: [] })
  })

  test('fichier modifié', () => {
    const old = { ...song, files: [stored('a.pdf', 9), stored('v.mp4', 20)] }
    const plan = planImport(group, old, undefined)
    expect(plan.unchanged).toBe(false)
    expect(names(plan.toCopy)).toEqual(['a.pdf'])
    expect(plan.stale).toEqual([])
  })

  test('fichier retiré du dossier', () => {
    const old = { ...song, files: [...song.files, stored('b.pdf', 1)] }
    expect(planImport(group, old, undefined)).toMatchObject({ unchanged: false, toCopy: [], stale: ['b.pdf'] })
  })

  test('nouveau morceau', () => {
    const plan = planImport(group, undefined, 'https://y')
    expect(plan.unchanged).toBe(false)
    expect(names(plan.toCopy)).toEqual(['a.pdf', 'v.mp4'])
    expect(plan.stale).toEqual([])
  })
})

test('describeSong', () => {
  const f = (name: string) => ({ name, size: 1, lastModified: 1, type: '' })
  const song: Song = { id: 'X/A', artist: 'X', name: 'A', files: [f('a.gp'), f('b.pdf'), f('c.pdf'), f('v.mp4')], importedAt: 0 }
  expect(describeSong(song)).toBe('1 Guitar Pro · 2 PDF · Vidéo')
  expect(describeSong({ ...song, files: [], youtubeUrl: 'https://y' })).toBe('YouTube')
  expect(describeSong({ ...song, files: [] })).toBe('Aucune tablature ni vidéo')
})

test('formatBytes', () => {
  expect(formatBytes(0)).toBe('0 octets')
  expect(formatBytes(1500)).toBe('2 Ko')
  expect(formatBytes(3_240_000_000)).toBe('3,2 Go')
})

test('importSummary', () => {
  expect(importSummary(3, 2, 0, false)).toBe('3 morceaux ajoutés, 2 mis à jour.')
  expect(importSummary(3, 2, 1, false)).toBe('3 morceaux ajoutés, 2 mis à jour, 1 retiré.')
  expect(importSummary(1, 0, 0, false)).toBe('1 morceau ajouté.')
  expect(importSummary(0, 2, 0, false)).toBe('2 morceaux mis à jour.')
  expect(importSummary(0, 0, 2, false)).toBe('2 morceaux retirés.')
  expect(importSummary(0, 0, 0, false)).toBe('Aucun changement.')
  expect(importSummary(4, 1, 0, true)).toBe('Import annulé. 5 morceaux importés.')
  expect(importSummary(4, 1, 2, true)).toBe('Import annulé. 5 morceaux importés, 2 retirés.')
})

test('missingSongs : morceaux disparus, et garde « mauvais dossier »', () => {
  const song = (id: string) => ({ id, artist: '', name: id, files: [], importedAt: 0 })
  const group = (id: string) => ({ id, artist: '', name: id, tabs: [] })
  expect(missingSongs([song('A'), song('B')], [group('A'), group('C')])).toEqual({ missing: [song('B')], wrongFolder: false })
  expect(missingSongs([song('A'), song('B')], [group('C')])).toEqual({ missing: [], wrongFolder: true })
  expect(missingSongs([], [group('C')])).toEqual({ missing: [], wrongFolder: false })
})

describe('tabLabels', () => {
  test('retire le nom du morceau et les séparateurs, met une majuscule', () => {
    expect(tabLabels('Hotel California', ['Hotel California - solo.pdf', 'Hotel California.gp'])).toEqual([
      'Solo',
      'Guitar Pro',
    ])
    expect(tabLabels('Wish', ['Wish_rythmique.gp5', 'wish – intro.PDF', 'Partie 2.pdf'])).toEqual([
      'Rythmique',
      'Intro',
      'Partie 2',
    ])
  })

  test('fichier au nom du morceau : son type', () => {
    expect(tabLabels('Wish', ['Wish.pdf'])).toEqual(['PDF'])
  })

  test('ne coupe pas un mot qui commence comme le morceau', () => {
    expect(tabLabels('Time', ['Timeless.pdf'])).toEqual(['Timeless'])
  })

  test('nom du morceau en NFC, fichier en NFD', () => {
    expect(tabLabels('\u00c9t\u00e9', ['E\u0301te\u0301 - solo.pdf'])).toEqual(['Solo'])
  })

  test('doublons : le type, puis le nom du fichier', () => {
    expect(tabLabels('A', ['A - solo.gp', 'A - solo.pdf'])).toEqual(['Solo (Guitar Pro)', 'Solo (PDF)'])
    expect(tabLabels('A', ['A.gp', 'A.gp5'])).toEqual(['A.gp', 'A.gp5'])
  })
})

test('adresse d’un morceau : aller-retour et cas limites', () => {
  const id = 'AC/DC/Back in Black #1 & 50 %'
  expect(songIdFromHash(songHash(id))).toBe(id)
  expect(songIdFromHash('')).toBeNull()
  expect(songIdFromHash('#autre')).toBeNull()
  expect(songIdFromHash('#morceau=%E0')).toBe('')
})

test('keySplit : pas de 5 %, bornes 25–75, Entrée = défaut', () => {
  expect(keySplit('ArrowRight', 50, 40)).toBe(55)
  expect(keySplit('ArrowUp', 27, 40)).toBe(25)
  expect(keySplit('ArrowDown', 74, 40)).toBe(75)
  expect(keySplit('Home', 50, 40)).toBe(25)
  expect(keySplit('End', 50, 40)).toBe(75)
  expect(keySplit('Enter', 70, 40)).toBe(40)
  expect(keySplit('a', 50, 40)).toBeUndefined()
})

test('réimport : les repères du morceau existant sont conservés', () => {
  const group = { id: 'Eagles/Solo', artist: 'Eagles', name: 'Solo', tabs: [] }
  const old: Song = { ...group, files: [], importedAt: 0, markers: [{ time: 12, name: 'Intro' }], status: 'done', statusAt: 5, practice: { '2026-12-13': 60 } }
  expect(importedSong(group, old, [], undefined).status).toBe('done')
  expect(importedSong(group, old, [], undefined)).toMatchObject({ statusAt: 5, practice: { '2026-12-13': 60 } })
  expect(importedSong(group, old, [], undefined).markers).toEqual([{ time: 12, name: 'Intro' }])
  expect(importedSong(group, undefined, [], undefined).markers).toBeUndefined()
})

test('réimport : les réglages restent, sauf ceux des fichiers disparus', () => {
  const group = { id: 'Eagles/Solo', artist: 'Eagles', name: 'Solo', tabs: [] }
  const file = { name: 'solo.pdf', size: 1, lastModified: 1, type: '' }
  const old: Song = {
    ...group,
    files: [],
    importedAt: 0,
    split: { side: 60, stacked: 40 },
    tab: 'solo.pdf',
    metronome: { bpm: 90, accent: true, beats: 3, volume: 0.5 },
    settings: { 'solo.pdf': { zoom: 2 }, 'ancien.gp': { speed: 50 }, 'youtube.txt': { speed: 75 } },
  }
  const song = importedSong(group, old, [file], undefined)
  expect(song.settings).toEqual({ 'solo.pdf': { zoom: 2 } })
  expect(song.split).toEqual({ side: 60, stacked: 40 })
  expect(song.tab).toBe('solo.pdf')
  expect(song.metronome).toEqual({ bpm: 90, accent: true, beats: 3, volume: 0.5 })
  expect(importedSong(group, old, [], 'https://youtu.be/x').settings).toEqual({ 'youtube.txt': { speed: 75 } })
})

test('nextStatus : À travailler → En cours → Terminé → Plus tard → À travailler', () => {
  expect(nextStatus(undefined)).toBe('learning')
  expect(nextStatus('learning')).toBe('done')
  expect(nextStatus('done')).toBe('later')
  expect(nextStatus('later')).toBeUndefined()
})

test('filterSongs : casse et accents ignorés, artiste ou morceau, filtre d’état', () => {
  const song = (artist: string, name: string, status?: Song['status']): Song => ({ id: `${artist}/${name}`, artist, name, files: [], importedAt: 0, status })
  const songs = [song('Beyoncé', 'Halo', 'done'), song('Eagles', 'Hotel California', 'learning'), song('Eagles', 'Take It Easy'), song('Eagles', 'Desperado', 'later')]
  const ids = (q: string, f: Parameters<typeof filterSongs>[2] = 'all') => filterSongs(songs, q, f).map((s) => s.name)
  expect(ids('beyonce')).toEqual(['Halo'])
  expect(ids(' EAGLES ')).toEqual(['Hotel California', 'Take It Easy', 'Desperado'])
  expect(ids('', 'later')).toEqual(['Desperado'])
  expect(ids('hôtel')).toEqual(['Hotel California'])
  expect(ids('', 'todo')).toEqual(['Take It Easy'])
  expect(ids('eagles', 'done')).toEqual([])
})

test('importedSong ignore une tablature choisie absente du dossier', () => {
  const group = { id: 'A/B', artist: 'A', name: 'B', tabs: [] }
  const file = { name: 'b.pdf', size: 1, lastModified: 1, type: '' }
  expect(importedSong(group, { tab: 'b.pdf' }, [file], undefined).tab).toBe('b.pdf')
  expect(importedSong(group, { tab: 'disparu.pdf' }, [file], undefined).tab).toBeUndefined()
})

describe('monogram', () => {
  test('initiales des mots en majuscule, deux au plus', () => {
    expect(monogram('Sultans of Swing')).toBe('SS')
    expect(monogram('Hotel California Live')).toBe('HC')
    expect(monogram('22 Acacia Avenue')).toBe('2A')
  })
  test('sinon la première lettre', () => {
    expect(monogram('wonderwall')).toBe('W')
    expect(monogram('')).toBe('')
  })
})

describe('tintIndex', () => {
  test('stable et entre 0 et 3', () => {
    expect(tintIndex('Eagles')).toBe(tintIndex('Eagles'))
    expect(tintIndex('ab')).toBe((97 + 98) % 4)
    expect(tintIndex('')).toBe(0)
  })
})

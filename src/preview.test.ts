import { describe, expect, it } from 'vitest'
import { placeBubble, previewSource, type Song } from './library.ts'

const song = (extra: Partial<Song>): Song => ({ id: 'a/b', artist: 'a', name: 'b', files: [], importedAt: 0, ...extra })
const file = (name: string) => ({ name, size: 1, lastModified: 0, type: '' })
const yt = 'https://youtu.be/dQw4w9WgXcQ'

describe('previewSource', () => {
  it('préfère le fichier vidéo et part du point A', () => {
    const s = song({ files: [file('t.pdf'), file('v.mp4')], youtubeUrl: yt, settings: { 'v.mp4': { loop: { a: 12.5, b: 20 } } } })
    expect(previewSource(s, true)).toEqual({ file: 'v.mp4', start: 12.5 })
  })
  it('prend YouTube en ligne seulement, point A arrondi', () => {
    const s = song({ youtubeUrl: yt, settings: { 'youtube.txt': { loop: { a: 7.6 } } } })
    expect(previewSource(s, true)).toEqual({ youtube: 'dQw4w9WgXcQ', start: 8 })
    expect(previewSource(s, false)).toBeUndefined()
  })
  it('sans vidéo ni point A valide', () => {
    expect(previewSource(song({ files: [file('t.pdf')] }), true)).toBeUndefined()
    expect(previewSource(song({ files: [file('v.mov')], settings: { 'v.mov': { loop: { a: -1 } } } }), true)).toEqual({ file: 'v.mov', start: 0 })
  })
})

describe('placeBubble', () => {
  const view = { width: 1000, height: 800 }
  const none = { top: 0, right: 0, bottom: 0, left: 0 }
  it('au-dessus et centrée quand il y a la place', () => {
    expect(placeBubble({ top: 400, bottom: 476, left: 100, right: 500 }, 320, 180, 8, view, none, 20)).toEqual({ left: 140, top: 212 })
  })
  it('en dessous sous la barre, et ramenée dans l’écran', () => {
    expect(placeBubble({ top: 100, bottom: 176, left: 0, right: 100 }, 320, 180, 8, view, { ...none, left: 10 }, 20)).toEqual({ left: 30, top: 184 })
  })
})

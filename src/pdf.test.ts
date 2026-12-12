import { expect, test } from 'vitest'
import { currentPage, drawnPages, layoutPages, pixelRatio, pointAt, screenStep, stepZoom, yOf, zoomText } from './pdf.ts'

test('pas de zoom de 25 %, bornés, depuis un zoom libre', () => {
  expect(stepZoom(1, 1)).toBe(1.25)
  expect(stepZoom(1, -1)).toBe(0.75)
  expect(stepZoom(1.1, 1)).toBe(1.25)
  expect(stepZoom(1.1, -1)).toBe(1)
  expect(stepZoom(3, 1)).toBe(3)
  expect(stepZoom(0.5, -1)).toBe(0.5)
  expect(zoomText(1)).toBe('Largeur')
  expect(zoomText(1.25)).toBe('125 %')
})

test('saut d’un écran et plafond de pixels', () => {
  expect(screenStep(1000)).toBe(850)
  expect(pixelRatio(800, 1000, 2)).toBe(2)
  const r = pixelRatio(4000, 5000, 2)
  expect(4000 * r * 5000 * r).toBeCloseTo(16_000_000)
})

test('disposition, ancrage et page courante', () => {
  const small = layoutPages([1.5, 1.5], 100) // pages de 150, marges de 8
  expect(small.tops).toEqual([8, 166])
  expect(small.total).toBe(324)
  const point = pointAt(small, 166 + 75)
  expect(point).toEqual({ page: 1, at: 0.5 })
  expect(yOf(layoutPages([1.5, 1.5], 200), point)).toBe(8 + 300 + 8 + 150)
  expect(yOf(small, pointAt(small, 0))).toBe(0) // en haut, la marge reste visible
  expect(currentPage(small, 0, 100)).toBe(0)
  expect(currentPage(small, 120, 300)).toBe(1)
})

test('pages dessinées : visibles plus une de chaque côté', () => {
  const layout = layoutPages([1, 1, 1, 1, 1], 100) // pages de 100, haut à 8, 116, 224…
  expect(drawnPages(layout, 0, 100)).toEqual({ first: 0, last: 1 })
  expect(drawnPages(layout, 200, 300)).toEqual({ first: 0, last: 3 })
})

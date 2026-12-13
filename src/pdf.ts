// Calculs de l'affichage PDF : zoom, disposition des pages, netteté, page courante.

export const minZoom = 0.5
export const maxZoom = 3
export const pageGap = 8
const maxPixels = 16_000_000 // limite d'un canevas sur Safari iPad

export const clampZoom = (z: number) => Math.min(maxZoom, Math.max(minZoom, z))

// Pas de 25 % ; depuis un zoom libre (pincement), va au palier suivant dans le sens demandé.
export function stepZoom(z: number, direction: 1 | -1) {
  const steps = z / 0.25
  const next = direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1
  return clampZoom(next * 0.25)
}

export const zoomText = (z: number) => (Math.abs(z - 1) < 1e-6 ? 'Largeur' : `${Math.round(z * 100)} %`)

// Hauteur d'un saut : un écran moins 15 % de recouvrement.
export const screenStep = (viewHeight: number) => Math.round(viewHeight * 0.85)

// Pixels par point CSS : devicePixelRatio, réduit si le canevas dépasserait le plafond.
export const pixelRatio = (width: number, height: number, dpr: number) =>
  Math.min(dpr, Math.sqrt(maxPixels / Math.max(1, width * height)))

// Haut de chaque page (après la marge du haut) pour une largeur de page donnée ; ratios = hauteur / largeur.
export function layoutPages(ratios: number[], width: number) {
  const tops: number[] = []
  let y = pageGap
  for (const r of ratios) {
    tops.push(y)
    y += width * r + pageGap
  }
  return { tops, heights: ratios.map((r) => width * r), total: y }
}

type Layout = ReturnType<typeof layoutPages>

// Point du document à la hauteur y : page et position dans la page (0 à 1, au-delà dans les marges).
export function pointAt({ tops, heights }: Layout, y: number) {
  let i = tops.findLastIndex((t) => t <= y)
  if (i < 0) i = 0
  return { page: i, at: heights[i] ? (y - tops[i]) / heights[i] : 0 }
}

export const yOf = ({ tops, heights }: Layout, { page, at }: { page: number; at: number }) =>
  (tops[page] ?? 0) + (heights[page] ?? 0) * at

// Page qui occupe le plus de la vue.
export function currentPage({ tops, heights }: Layout, top: number, bottom: number) {
  let best = 0
  let bestSeen = -1
  tops.forEach((t, i) => {
    const seen = Math.min(bottom, t + heights[i]) - Math.max(top, t)
    if (seen > bestSeen) [best, bestSeen] = [i, seen]
  })
  return best
}

// Pages à dessiner : celles visibles entre top et bottom, plus une de chaque côté.
export function drawnPages({ tops, heights }: Layout, top: number, bottom: number) {
  const first = Math.max(0, tops.findIndex((t, i) => t + heights[i] > top) - 1)
  return { first, last: tops.findLastIndex((t) => t < bottom) + 1 }
}

// Position dans un segment (début et taille à l'écran), de 0 à 1, arrondie au millième.
export const ratio = (v: number, start: number, size: number) => Math.round(Math.min(1, Math.max(0, (v - start) / (size || 1))) * 1000) / 1000

// Point touché sur une page (haut et hauteur de la page à l'écran).
export const pointIn = (page: number, y: number, pageTop: number, pageHeight: number) => ({ page, at: ratio(y, pageTop, pageHeight) })

// Défilement qui met le point au tiers haut de la vue (pageTop : haut de la page par rapport à la vue).
export const scrollTarget = (scrollTop: number, pageTop: number, pageHeight: number, at: number, viewHeight: number) =>
  Math.max(0, Math.round(scrollTop + pageTop + at * pageHeight - viewHeight / 3))

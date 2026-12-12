// Vidéo YouTube : lecture du lien, vitesses permises, chargement de l'API iframe et adaptateur pour le lecteur.

// Le strict nécessaire de l'API iframe YouTube.
export interface YouTubePlayer {
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  getPlaybackRate(): number
  setPlaybackRate(rate: number): void
  getAvailablePlaybackRates(): number[]
  getIframe(): HTMLIFrameElement
  destroy(): void
}

interface YouTubeEvent {
  target: YouTubePlayer
  data: number
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        options: {
          videoId: string
          host: string
          playerVars: Record<string, number>
          events: Record<'onReady' | 'onStateChange' | 'onError', (event: YouTubeEvent) => void>
        },
      ) => YouTubePlayer
    }
    onYouTubeIframeAPIReady?: () => void
  }
}

export const ended = 0
export const playing = 1
export const buffering = 3

// « 90 », « 90s », « 1m30s », « 1h2m3s » : en secondes.
export function parseStart(value: string | null): number {
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(value ?? '')
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

// Identifiant de la vidéo et position de départ, depuis les formes courantes de lien ; undefined si ce n'en est pas un.
export function parseYouTube(link: string): { id: string; start: number } | undefined {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return undefined
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const path = url.pathname.split('/').filter(Boolean)
  const id =
    host === 'youtu.be'
      ? path[0]
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? path[0] === 'watch'
          ? url.searchParams.get('v')
          : ['shorts', 'embed', 'v'].includes(path[0])
            ? path[1]
            : undefined
        : undefined
  if (!id || id === 'videoseries' || !/^[\w-]{11}$/.test(id)) return undefined
  return { id, start: parseStart(url.searchParams.get('t') ?? url.searchParams.get('start')) }
}

// Erreur du lecteur (code de l'API, -1 si le script ne se charge pas) : clé du message affiché.
export function youtubeError(code: number) {
  if (code === -1) return 'offline'
  if (code === 2) return 'invalid'
  if (code === 100) return '100'
  if (code === 101 || code === 150) return '101'
  return 'other'
}

// Vitesses de YouTube en %, limitées à 25…100 % ; 100 % si la liste est vide.
export function youtubeSpeeds(rates: number[]): number[] {
  const percents = rates.map((r) => Math.round(r * 100)).filter((p) => p >= 25 && p <= 100)
  return [...new Set([...percents, 100])].sort((a, b) => a - b)
}

// Script de l'API chargé une seule fois, à la première vidéo YouTube ; nouvel essai possible après un échec.
let api: Promise<NonNullable<Window['YT']>> | undefined
export function loadYouTubeApi() {
  api ??= new Promise<NonNullable<Window['YT']>>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    const fail = () => {
      script.remove()
      api = undefined
      reject(new Error('API YouTube injoignable'))
    }
    script.onerror = fail
    // Wi-Fi sans Internet : la requête peut rester en attente sans jamais échouer.
    const timer = setTimeout(fail, 15000)
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      resolve(window.YT!)
    }
    document.head.append(script)
  })
  return api
}

// Le lecteur YouTube vu comme un élément <video> pour la barre de transport.
export function youtubeMedia(p: YouTubePlayer) {
  return {
    get currentTime() {
      return p.getCurrentTime()
    },
    set currentTime(t: number) {
      p.seekTo(t, true)
    },
    get paused() {
      const s = p.getPlayerState()
      return s !== playing && s !== buffering
    },
    get playbackRate() {
      return p.getPlaybackRate()
    },
    set playbackRate(rate: number) {
      p.setPlaybackRate(rate)
    },
    play() {
      if (p.getPlayerState() === ended) p.seekTo(0, true)
      p.playVideo()
      return Promise.resolve()
    },
    pause() {
      p.pauseVideo()
    },
  }
}

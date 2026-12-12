// Logique pure du métronome : tempo borné, intervalle entre deux clics, temps accentué.
export interface MetronomeSettings {
  bpm: number
  accent: boolean
  beats: number // temps par mesure : 2, 3 ou 4
  volume: number // de 0 à 1
}

export const minBpm = 30
export const maxBpm = 250
export const defaultMetronome: MetronomeSettings = { bpm: 80, accent: false, beats: 4, volume: 1 }

// Saisie ramenée aux bornes ; vide ou invalide : la valeur précédente.
export function clampBpm(value: number, previous: number): number {
  return Number.isFinite(value) ? Math.min(maxBpm, Math.max(minBpm, Math.round(value))) : previous
}

export const beatInterval = (bpm: number) => 60 / bpm // secondes

// Prochain temps à programmer : saute ceux déjà passés (page en retard) pour ne pas les jouer tous d'un coup.
export function skipMissed(next: number, beat: number, now: number, interval: number) {
  const missed = next < now ? Math.ceil((now - next) / interval) : 0
  return { next: next + missed * interval, beat: beat + missed }
}

// beat : numéro du clic depuis le démarrage (0 = 1er temps).
export const isAccented = (beat: number, { accent, beats }: MetronomeSettings) => accent && beat % beats === 0

// Réglages enregistrés (peut-être abîmés ou absents) remis d'aplomb.
export function storedMetronome(value: Partial<MetronomeSettings> | undefined): MetronomeSettings {
  return {
    bpm: clampBpm(Number(value?.bpm), defaultMetronome.bpm),
    accent: value?.accent === true,
    beats: [2, 3, 4].includes(value?.beats as number) ? value!.beats! : defaultMetronome.beats,
    volume: typeof value?.volume === 'number' && value.volume >= 0 && value.volume <= 1 ? value.volume : defaultMetronome.volume,
  }
}

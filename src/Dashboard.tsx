// Page « Ma pratique » (fiche tableau-de-bord) : chiffres et graphiques calculés à l'affichage.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  artistRanking,
  artistToWork,
  donePercent,
  doneByMonth,
  doneThisYear,
  favoriteArtist,
  learningSongs,
  practiceLabel,
  songPractice,
  toRefresh,
  topPlayed,
  workSpeed,
} from './dashboard.ts'
import { daysBetween, today } from './guitars.ts'
import { BackButton } from './Guitars.tsx'
import { monogram, playedLabel, plural, tintIndex, type Song, type StatusFilter } from './library.ts'

interface Props {
  songs: Song[]
  onBack: () => void
  onOpen: (song: Song) => void
  onFilter: (filter: StatusFilter) => void
  onArtist: (artist: string) => void
  banner?: ReactNode
}

const artistName = (artist: string) => artist || 'Sans artiste'
const monthLetter = new Intl.DateTimeFormat('fr-FR', { month: 'narrow', timeZone: 'UTC' })
const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const utcDate = (day: string) => new Date(`${day}T00:00:00Z`)
const states: { filter: StatusFilter; status: Song['status']; label: string }[] = [
  { filter: 'done', status: 'done', label: 'Terminé' },
  { filter: 'learning', status: 'learning', label: 'En cours' },
  { filter: 'todo', status: undefined, label: 'À travailler' },
  { filter: 'later', status: 'later', label: 'Plus tard' },
]

export function ChartIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 20V12M12 20V5M19 20v-9" />
    </svg>
  )
}

function Ring({ percent }: { percent: number }) {
  const r = 18
  const length = 2 * Math.PI * r
  return (
    <svg className="ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--fill)" strokeWidth="5" />
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--success)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(length * percent) / 100} ${length}`} transform="rotate(-90 22 22)" />
    </svg>
  )
}

function SongRow({ song, onOpen, children }: { song: Song; onOpen: (song: Song) => void; children: ReactNode }) {
  return (
    <li>
      <button className="dash-row" onClick={() => onOpen(song)}>
        <span className="monogram" data-tint={tintIndex(song.artist)} aria-hidden="true">
          {monogram(song.name)}
        </span>
        <span className="dash-row-text">
          <span className="song-name">{song.name}</span>
          {children}
        </span>
      </button>
    </li>
  )
}

export default function Dashboard({ songs, onBack, onOpen, onFilter, onArtist, banner }: Props) {
  const [now] = useState(Date.now)
  const day = today(new Date(now))
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [allArtists, setAllArtists] = useState(false)
  useEffect(() => titleRef.current?.focus(), [])

  const done = donePercent(songs)
  const finished = doneThisYear(songs, day)
  const learning = learningSongs(songs)
  const ranking = artistRanking(songs)
  const favorite = favoriteArtist(ranking)
  const toWork = artistToWork(ranking)
  const top = topPlayed(songs, day)
  const months = doneByMonth(songs, day)
  const monthsMax = Math.max(...months.map((m) => m.count))
  const refresh = toRefresh(songs, now)
  const counts = states.map((s) => ({ ...s, count: songs.filter((song) => song.status === s.status).length }))

  return (
    <div className="app guitars dashboard">
      <header className="bar song-bar">
        <BackButton label="Morceaux" onClick={onBack} />
        <h1 className="song-title" tabIndex={-1} ref={titleRef}>
          Ma pratique
        </h1>
        <span className="bar-spacer" />
      </header>
      <main className="column content guitars-content">
        {banner}
        {!songs.length ? (
          <p className="empty">Importez votre dossier Guitare pour voir votre pratique.</p>
        ) : (
          <>
            <section aria-label="En bref">
              <dl className="dash-tiles">
                <div className="dash-tile">
                  <dt>{done ? `${done.done} sur ${done.total} terminés` : 'morceaux terminés'}</dt>
                  <dd>
                    {done && <Ring percent={done.percent} />}
                    <span role="img" aria-label={done ? `${done.percent} % des morceaux terminés, ${done.done} sur ${done.total}` : 'Aucun morceau à terminer'}>
                      {done ? `${done.percent} %` : '–'}
                    </span>
                  </dd>
                </div>
                <div className="dash-tile">
                  <dt>
                    {finished.year > 1 ? 'terminés' : 'terminé'} en {day.slice(0, 4)}
                    {finished.month > 0 && ` · dont ${finished.month} ce mois-ci`}
                  </dt>
                  <dd>{finished.year || '–'}</dd>
                </div>
              </dl>
            </section>

            <div className="dash-columns">
              {learning.length > 0 && (
                <section aria-labelledby="learning-title">
                  <h2 id="learning-title" className="section-title">
                    En cours ({learning.length})
                  </h2>
                  <ul className="guitar-panel dash-list" role="list">
                    {learning.map((song) => {
                      const speed = workSpeed(song)
                      const time = songPractice(song)
                      return (
                        <SongRow key={song.id} song={song} onOpen={onOpen}>
                          <span className="dash-meta">
                            {[artistName(song.artist), song.statusAt !== undefined && `depuis ${plural(Math.max(0, daysBetween(today(new Date(song.statusAt)), day)), 'jour', 'jours')}`].filter(Boolean).join(' · ')}
                          </span>
                          {speed !== undefined && (
                            <span className="speed">
                              <span className="speed-track" aria-hidden="true">
                                <span className={`speed-fill${speed >= 100 ? ' full' : ''}`} style={{ width: `${speed}%` }} />
                              </span>
                              <span className="dash-meta">Vitesse de travail : {speed} %</span>
                            </span>
                          )}
                          {time >= 1 && <span className="dash-meta">{practiceLabel(time)} jouées</span>}
                        </SongRow>
                      )
                    })}
                  </ul>
                </section>
              )}

              <section aria-labelledby="states-title">
                <h2 id="states-title" className="section-title">
                  Où en sont mes morceaux
                </h2>
                <div className="guitar-panel states-panel">
                  <div className="states-bar" aria-hidden="true">
                    {counts.map((s) => s.count > 0 && <span key={s.filter} data-filter={s.filter} style={{ flexGrow: s.count }} />)}
                  </div>
                  <ul className="states-legend" role="list">
                    {counts.map((s) => (
                      <li key={s.filter}>
                        <button className="states-item" disabled={!s.count} onClick={() => onFilter(s.filter)} aria-label={`${s.label} : ${s.count}, voir dans la bibliothèque`}>
                          <span className="states-dot" data-filter={s.filter} aria-hidden="true" />
                          {s.label}
                          <span className="states-count">{s.count}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>

            <div className="dash-columns">
              {ranking.length > 0 && (
                <section aria-labelledby="artists-title">
                  <h2 id="artists-title" className="section-title">
                    Artistes
                  </h2>
                  <div className="guitar-panel">
                    {(favorite || toWork) && (
                      <dl className="artist-awards">
                        {favorite && (
                          <div>
                            <dt>Artiste préféré</dt>
                            <dd>
                              {favorite.artist}
                              <span className="dash-meta">{plural(favorite.done, 'terminé', 'terminés')}</span>
                            </dd>
                          </div>
                        )}
                        {toWork && (
                          <div>
                            <dt>À travailler</dt>
                            <dd>
                              {toWork.artist}
                              <span className="dash-meta">{plural(toWork.open, 'pas encore terminé', 'pas encore terminés')}</span>
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}
                    <ol className="artist-ranking" role="list">
                      {(allArtists ? ranking : ranking.slice(0, 5)).map((a) => (
                        <li key={a.artist}>
                          <button className="ranking-row" onClick={() => onArtist(a.artist)} aria-label={`${artistName(a.artist)} : ${a.done} terminés sur ${a.total}`}>
                            <span className="ranking-name">{artistName(a.artist)}</span>
                            <span className="ranking-track" aria-hidden="true">
                              <span style={{ width: `${(a.done / a.total) * 100}%` }} />
                            </span>
                            <span className="ranking-count" aria-hidden="true">
                              {a.done}/{a.total}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    {ranking.length > 5 && (
                      <button className="text-button" aria-expanded={allArtists} onClick={() => setAllArtists(!allArtists)}>
                        {allArtists ? 'Voir moins' : 'Tout voir'}
                      </button>
                    )}
                  </div>
                </section>
              )}

              {top.length > 0 && (
                <section aria-labelledby="top-title">
                  <h2 id="top-title" className="section-title">
                    Le plus joué ces 30 jours
                  </h2>
                  <ol className="guitar-panel dash-list" role="list">
                    {top.map(({ song, seconds }) => (
                      <SongRow key={song.id} song={song} onOpen={onOpen}>
                        <span className="dash-meta">
                          {artistName(song.artist)} · {practiceLabel(seconds)}
                        </span>
                      </SongRow>
                    ))}
                  </ol>
                </section>
              )}
            </div>

            {monthsMax > 0 && (
              <section aria-labelledby="months-title">
                <h2 id="months-title" className="section-title">
                  Terminés par mois
                </h2>
                <ol className="guitar-panel months" role="list">
                  {months.map((m) => (
                    <li key={m.month} aria-label={`${monthName.format(utcDate(`${m.month}-01`))} : ${m.count}`}>
                      <span className="month-col" aria-hidden="true">
                        <span className="month-count">{m.count || ''}</span>
                        <span className="month-bar" style={{ height: `calc((100% - 20px) * ${m.count / monthsMax})` }} />
                      </span>
                      <span className="month-letter" aria-hidden="true">
                        {monthLetter.format(utcDate(`${m.month}-01`))}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {refresh.length > 0 && (
              <section aria-labelledby="refresh-title">
                <h2 id="refresh-title" className="section-title">
                  À rafraîchir
                </h2>
                <div className="guitar-panel">
                  <p className="refresh-caption">
                    {refresh.length > 1 ? `${refresh.length} morceaux terminés à reprendre` : '1 morceau terminé à reprendre'} : leur échéance est passée.
                  </p>
                  <ul className="dash-list" role="list">
                    {refresh.slice(0, 3).map((song) => (
                      <SongRow key={song.id} song={song} onOpen={onOpen}>
                        <span className="dash-meta">
                          {artistName(song.artist)} · {playedLabel(song.playedAt, now)}
                        </span>
                      </SongRow>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}

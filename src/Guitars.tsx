// Page « Mes guitares » : guitares, changements de cordes et statistiques.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { monogram, plural, tintIndex } from './library.ts'
import { deleteGuitar, writeGuitar } from './storage.ts'
import {
  averageDays,
  currentSet,
  daysBetween,
  describeSet,
  formatDate,
  kindLabels,
  nextChange,
  nextLabel,
  sinceLabel,
  sortChanges,
  statsBy,
  summary,
  today,
  wornSets,
  type Guitar,
  type GuitarKind,
  type SetStats,
  type StringChange,
} from './guitars.ts'

const commonBrands = ['Ernie Ball', 'D’Addario', 'Elixir', 'Fender', 'Gibson', 'Martin', 'Dunlop', 'GHS', 'Rotosound', 'DR', 'Savarez', 'La Bella']
const commonGauges = ['09-42', '10-46', '11-49', '12-53', '12-54', '13-56']

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const ratingText = (rating: number) => `${rating.toFixed(1).replace('.', ',').replace(',0', '')} ★`
const days = (n: number) => plural(Math.round(n), 'jour', 'jours')

export const GuitarIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12.5 11.5 20 4M17.5 2.5l4 4" />
    <path d="M11 9.5c-2-2-5.3-1.5-7 .8-1.4 1.9-.7 3.4-1.8 4.5-1.2 1.2-1.5 3 .2 4.7s3.5 1.4 4.7.2c1.1-1.1 2.6-.4 4.5-1.8 2.3-1.7 2.8-5 .8-7z" />
    <circle cx="8.5" cy="15.5" r="1.5" />
    <path d="m5 18 1.5 1.5" />
  </svg>
)

const StringsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M7 3v18M12 3v18M17 3v18" />
  </svg>
)

const StarIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
  </svg>
)

// Cinq boutons radio natifs ; toucher de nouveau l'étoile choisie retire la note.
function Stars({ name, value, label }: { name: string; value?: number; label: string }) {
  const last = useRef(value)
  return (
    <fieldset className="stars">
      <legend>{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} title={plural(n, 'étoile', 'étoiles')}>
          <input
            type="radio"
            name={name}
            value={n}
            defaultChecked={value === n}
            aria-label={plural(n, 'étoile', 'étoiles')}
            onClick={(e) => {
              if (last.current === n) e.currentTarget.checked = false
              last.current = last.current === n ? undefined : n
            }}
          />
          <StarIcon />
        </label>
      ))}
    </fieldset>
  )
}

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="text-button back-button" onClick={onClick}>
      <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 2 2 10l8 8" />
      </svg>
      {label}
    </button>
  )
}

function StatsTable({ caption, stats }: { caption: string; stats: SetStats[] }) {
  const longest = Math.max(...stats.map((s) => s.average ?? 0), 1)
  return (
    <table className="stats-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead className="visually-hidden">
        <tr>
          <th scope="col">Cordes</th>
          <th scope="col">Jeux posés</th>
          <th scope="col">Durée moyenne</th>
          <th scope="col">Note moyenne</th>
        </tr>
      </thead>
      <tbody>
        {stats.map((s) => (
          <tr key={s.label}>
            <th scope="row">{s.label}</th>
            <td className="secondary">{plural(s.count, 'jeu', 'jeux')}</td>
            <td className="stats-duration">
              {s.average === undefined ? '–' : days(s.average)}
              {s.average !== undefined && <span className="stats-bar" style={{ width: `${(s.average / longest) * 100}%` }} aria-hidden="true" />}
            </td>
            <td className="secondary">{s.rating === undefined ? '–' : ratingText(s.rating)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type Editing = { kind: 'guitar'; guitar?: Guitar } | { kind: 'change'; guitar: Guitar; change?: StringChange } | { kind: 'delete'; guitar: Guitar }

interface Props {
  guitars: Guitar[]
  guitarId: string | null
  onBack: () => void
  onOpen: (id: string) => void
  onChanged: () => Promise<void>
  banner?: ReactNode
}

export default function GuitarsView({ guitars, guitarId, onBack, onOpen, onChanged, banner }: Props) {
  const [now] = useState(() => today())
  const [editing, setEditing] = useState<Editing | null>(null)
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [announce, setAnnounce] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const guitar = guitars.find((g) => g.id === guitarId)

  useEffect(() => titleRef.current?.focus(), [guitarId])

  useEffect(() => {
    if (editing) dialogRef.current?.showModal()
  }, [editing])

  function edit(next: Editing) {
    setError('')
    setConfirmRemove(false)
    setEditing(next)
  }

  async function save(action: () => Promise<void>, message: string) {
    try {
      await action()
    } catch (e) {
      setError(`L’enregistrement a échoué : ${(e as Error).message}.`)
      return false
    }
    await onChanged().catch(() => {})
    setAnnounce(message)
    dialogRef.current?.close()
    return true
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '').trim() || undefined
    if (editing?.kind === 'guitar') {
      const next: Guitar = { ...(editing.guitar ?? { id: crypto.randomUUID(), changes: [] }), name: text('name') ?? '', model: text('model'), kind: (text('kind') as GuitarKind) || undefined }
      return save(() => writeGuitar(next), editing.guitar ? 'Guitare modifiée.' : 'Guitare ajoutée.')
    }
    if (editing?.kind !== 'change') return
    const date = text('date') ?? ''
    if (date > now) return setError('La date ne peut pas être dans le futur.')
    const priceText = text('price')
    const price = priceText === undefined ? undefined : Number(priceText.replace(',', '.'))
    if (Number.isNaN(price)) return setError('Le prix doit être un nombre, par exemple 9,90.')
    const change: StringChange = {
      id: editing.change?.id ?? crypto.randomUUID(),
      date,
      brand: text('brand') ?? '',
      set: text('set'),
      gauge: text('gauge'),
      price,
      rating: Number(data.get('rating')) || undefined,
      note: text('note'),
    }
    const retired = Number(data.get('retiredRating')) || undefined
    const rateRetired = retired && retiring && change.date >= retiring.date // un changement plus ancien ne retire pas le jeu en place
    const changes = editing.guitar.changes.flatMap((c) => (c.id === change.id ? [] : [rateRetired && c.id === retiring.id ? { ...c, rating: retired } : c]))
    const next = { ...editing.guitar, changes: sortChanges([...changes, change]) }
    save(() => writeGuitar(next), editing.change ? 'Changement modifié.' : `Cordes changées sur ${next.name}.`)
  }

  function removeChange() {
    if (editing?.kind !== 'change' || !editing.change) return
    if (!confirmRemove) return setConfirmRemove(true)
    const { guitar, change } = editing
    save(() => writeGuitar({ ...guitar, changes: guitar.changes.filter((c) => c.id !== change.id) }), 'Changement supprimé.')
  }

  async function removeGuitar(g: Guitar) {
    if (await save(() => deleteGuitar(g.id), `${g.name} supprimée.`)) onBack()
  }

  // Le jeu en place, que l'on retire en ajoutant un changement : on peut le noter s'il ne l'est pas encore.
  const retiring = editing?.kind === 'change' && !editing.change ? currentSet(editing.guitar) : undefined
  const allChanges = guitars.flatMap((g) => g.changes)
  const unique = (values: (string | undefined)[]) => [...new Set(values.filter(Boolean))] as string[]
  const latest = sortChanges(allChanges).at(-1)

  function card(g: Guitar) {
    const current = currentSet(g)
    const average = averageDays([g])
    const next = nextChange(g, guitars)
    return (
      <li key={g.id} className="guitar-card">
        <button className="guitar-open" onClick={() => onOpen(g.id)}>
          <span className="monogram" data-tint={tintIndex(g.name)} aria-hidden="true">
            {monogram(g.name)}
          </span>
          <span className="guitar-text">
            <span className="guitar-name">{g.name}</span>
            {(g.model || g.kind) && <span className="guitar-detail">{[g.model, g.kind && kindLabels[g.kind]].filter(Boolean).join(' · ')}</span>}
            <span className="guitar-detail">{current ? `${describeSet(current)} · ${sinceLabel(daysBetween(current.date, now))}` : 'Aucun changement de cordes enregistré.'}</span>
            {next && (
              <span className="guitar-detail">
                {nextLabel(next, now)}
                {average !== undefined && ` · moyenne ${days(average)} sur ${plural(wornSets(g).length, 'jeu', 'jeux')}`}
              </span>
            )}
          </span>
        </button>
        {!g.archived && (
          <button className="tinted-button change-button" aria-label={`Cordes changées : ${g.name}`} title="Cordes changées" onClick={() => edit({ kind: 'change', guitar: g })}>
            <StringsIcon />
            <span className="change-label">Cordes changées</span>
          </button>
        )}
      </li>
    )
  }

  function dialogContent() {
    if (!editing) return null
    if (editing.kind === 'delete') {
      return (
        <>
          <h2 id="sheet-title">Supprimer {editing.guitar.name} ?</h2>
          <p className="secondary">Son historique de cordes sera effacé. Pour la garder dans les statistiques, archivez-la plutôt.</p>
          <p className="sheet-error" role="alert">
            {error}
          </p>
          <div className="confirm-actions">
            <button className="text-button" onClick={() => dialogRef.current?.close()}>
              Annuler
            </button>
            <button className="filled-button destructive" onClick={() => removeGuitar(editing.guitar)}>
              Supprimer
            </button>
          </div>
        </>
      )
    }
    const isGuitar = editing.kind === 'guitar'
    const change = isGuitar ? undefined : editing.change
    const prefill = change ?? (isGuitar ? undefined : (currentSet(editing.guitar) ?? latest))
    return (
      <form onSubmit={submit}>
        <h2 id="sheet-title">{isGuitar ? (editing.guitar ? 'Modifier la guitare' : 'Nouvelle guitare') : change ? 'Modifier le changement' : `Cordes changées · ${editing.guitar.name}`}</h2>
        {isGuitar ? (
          <>
            <label className="field">
              Nom
              <input name="name" required autoComplete="off" defaultValue={editing.guitar?.name} placeholder="Strat, Martin…" />
            </label>
            <label className="field">
              Marque et modèle
              <input name="model" autoComplete="off" defaultValue={editing.guitar?.model} placeholder="Fender Stratocaster" />
            </label>
            <div className="segmented guitar-kind" role="radiogroup" aria-label="Type">
              {(Object.entries(kindLabels) as [GuitarKind, string][]).map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name="kind" value={value} defaultChecked={editing.guitar?.kind === value} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <label className="field">
              Date
              <input name="date" type="date" required max={now} defaultValue={change?.date ?? now} />
            </label>
            <label className="field">
              Marque
              <input name="brand" required list="brands" autoComplete="off" defaultValue={prefill?.brand} />
            </label>
            <div className="field-row">
              <label className="field">
                Référence
                <input name="set" list="sets" autoComplete="off" defaultValue={prefill?.set} placeholder="Regular Slinky" />
              </label>
              <label className="field">
                Tirant
                <input name="gauge" list="gauges" autoComplete="off" defaultValue={prefill?.gauge} placeholder="10-46" />
              </label>
            </div>
            <label className="field">
              Prix (€, facultatif)
              <input name="price" inputMode="decimal" autoComplete="off" defaultValue={change?.price?.toString().replace('.', ',')} />
            </label>
            <Stars name="rating" value={change?.rating} label="Note de ce jeu (facultative)" />
            {retiring && !retiring.rating && <Stars name="retiredRating" label={`Note du jeu retiré : ${describeSet(retiring)}`} />}
            <label className="field">
              Remarque
              <input name="note" autoComplete="off" defaultValue={change?.note} />
            </label>
            <datalist id="brands">
              {unique([...allChanges.map((c) => c.brand), ...commonBrands]).map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <datalist id="sets">
              {unique(allChanges.map((c) => c.set)).map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <datalist id="gauges">
              {unique([...allChanges.map((c) => c.gauge), ...commonGauges]).map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </>
        )}
        <p className="sheet-error" role="alert">
          {error}
        </p>
        <div className="confirm-actions">
          <button type="button" className="text-button" onClick={() => dialogRef.current?.close()}>
            Annuler
          </button>
          <button type="submit" className="filled-button">
            {(isGuitar ? editing.guitar : change) ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
        {change && (
          <button type="button" className="text-button destructive-text sheet-delete" onClick={removeChange}>
            {confirmRemove ? 'Confirmer la suppression' : 'Supprimer ce changement'}
          </button>
        )}
      </form>
    )
  }

  const dialog = (
    <dialog ref={dialogRef} aria-labelledby="sheet-title" className="confirm sheet" onClose={() => setEditing(null)}>
      {dialogContent()}
    </dialog>
  )
  const live = (
    <p className="visually-hidden" aria-live="polite">
      {announce}
    </p>
  )

  if (guitar) {
    const current = currentSet(guitar)
    const average = averageDays([guitar])
    const next = nextChange(guitar, guitars)
    const changes = sortChanges(guitar.changes)
    return (
      <div className="app guitars">
        <header className="bar song-bar">
          <BackButton label="Mes guitares" onClick={onBack} />
          <h1 className="song-title" tabIndex={-1} ref={titleRef}>
            {guitar.name}
          </h1>
          <span className="bar-spacer" />
        </header>
        <main className="column content guitars-content">
          {banner}
          <section className="guitar-panel guitar-summary">
            {(guitar.model || guitar.kind) && <p className="secondary">{[guitar.model, guitar.kind && kindLabels[guitar.kind]].filter(Boolean).join(' · ')}</p>}
            <p>{current ? `${describeSet(current)} · ${sinceLabel(daysBetween(current.date, now))}` : 'Aucun changement de cordes enregistré.'}</p>
            {current && (
              <p className="secondary">
                {average === undefined ? 'Pas encore de durée moyenne : il faut un deuxième changement.' : `Durée moyenne : ${days(average)} sur ${plural(wornSets(guitar).length, 'jeu', 'jeux')}.`}
                {next && ` ${nextLabel(next, now)}.`}
              </p>
            )}
            {!guitar.archived && (
              <button className="filled-button" onClick={() => edit({ kind: 'change', guitar })}>
                Cordes changées
              </button>
            )}
          </section>
          {changes.length > 0 && (
            <section aria-labelledby="history-title">
              <h2 id="history-title" className="section-title">
                Historique
              </h2>
              <ul className="guitar-panel history" role="list">
                {changes
                  .map((c, i) => (
                    <li key={c.id}>
                      <button className="history-row" onClick={() => edit({ kind: 'change', guitar, change: c })}>
                        <span className="history-date">{formatDate(c.date)}</span>
                        <span className="history-set">
                          {describeSet(c)}
                          {(c.rating || c.price !== undefined || c.note) && (
                            <span className="guitar-detail">{[c.rating && ratingText(c.rating), c.price !== undefined && euros.format(c.price), c.note].filter(Boolean).join(' · ')}</span>
                          )}
                        </span>
                        <span className="history-duration">{changes[i + 1] ? `a duré ${days(daysBetween(c.date, changes[i + 1].date))}` : `en place ${sinceLabel(daysBetween(c.date, now))}`}</span>
                      </button>
                    </li>
                  ))
                  .reverse()}
              </ul>
            </section>
          )}
          <section className="guitar-actions">
            <button className="text-button" onClick={() => edit({ kind: 'guitar', guitar })}>
              Modifier la guitare
            </button>
            <button className="text-button" onClick={() => save(() => writeGuitar({ ...guitar, archived: !guitar.archived || undefined }), guitar.archived ? `${guitar.name} n’est plus archivée.` : `${guitar.name} archivée.`)}>
              {guitar.archived ? 'Ne plus archiver' : 'Archiver la guitare'}
            </button>
            <button className="text-button destructive-text" onClick={() => edit({ kind: 'delete', guitar })}>
              Supprimer la guitare…
            </button>
          </section>
          {live}
        </main>
        {dialog}
      </div>
    )
  }

  const active = guitars.filter((g) => !g.archived)
  const archived = guitars.filter((g) => g.archived)
  const stats = summary(guitars, now)
  return (
    <div className="app guitars">
      <header className="bar song-bar">
        <BackButton label="Morceaux" onClick={onBack} />
        <h1 className="song-title" tabIndex={-1} ref={titleRef}>
          Mes guitares
        </h1>
        <button className="icon-button" aria-label="Ajouter une guitare" title="Ajouter une guitare" onClick={() => edit({ kind: 'guitar' })}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </header>
      <main className="column content guitars-content">
        {banner}
        {!guitars.length ? (
          <section className="empty">
            <div className="empty-icon" aria-hidden="true">
              <GuitarIcon size={32} />
            </div>
            <h2>Aucune guitare pour l’instant</h2>
            <p className="secondary">Ajoutez vos guitares pour suivre vos changements de cordes.</p>
            <button className="filled-button" onClick={() => edit({ kind: 'guitar' })}>
              Ajouter une guitare
            </button>
          </section>
        ) : (
          <>
            {allChanges.length > 0 && (
              <section className="guitar-panel" aria-labelledby="summary-title">
                <h2 id="summary-title" className="panel-title">
                  En bref
                </h2>
                <dl className="tiles">
                  <div>
                    <dt>durée moyenne d’un jeu</dt>
                    <dd>{stats.average === undefined ? '–' : days(stats.average)}</dd>
                  </div>
                  <div>
                    <dt>
                      {stats.count > 1 ? 'changements' : 'changement'} en {stats.year}
                      {stats.cost !== undefined && ` · ${euros.format(stats.cost)}`}
                    </dt>
                    <dd>{stats.count}</dd>
                  </div>
                  <div>
                    <dt>marque la plus posée</dt>
                    <dd>{stats.topBrand ?? '–'}</dd>
                  </div>
                  <div>
                    <dt>prochain changement{stats.next && ` · ${stats.next.guitar.name}`}</dt>
                    <dd>{stats.next ? formatDate(stats.next.date, stats.next.date.slice(0, 4) !== stats.year) : '–'}</dd>
                  </div>
                </dl>
              </section>
            )}
            <section aria-labelledby="guitars-title">
              <h2 id="guitars-title" className="section-title">
                Guitares
              </h2>
              {active.length ? (
                <ul className="guitar-list" role="list">
                  {active.map(card)}
                </ul>
              ) : (
                <p className="secondary">Toutes vos guitares sont archivées.</p>
              )}
            </section>
            {allChanges.length > 0 && (
              <section aria-labelledby="brands-title">
                <h2 id="brands-title" className="section-title">
                  Par marque
                </h2>
                <div className="guitar-panel">
                  <StatsTable caption="Durée moyenne par marque" stats={statsBy(guitars, (c) => c.brand)} />
                  <details className="stats-details">
                    <summary>Par jeu (marque, référence, tirant)</summary>
                    <StatsTable caption="Durée moyenne par jeu" stats={statsBy(guitars, describeSet)} />
                  </details>
                </div>
              </section>
            )}
            {archived.length > 0 && (
              <details className="archived">
                <summary className="section-title">Archivées ({archived.length})</summary>
                <ul className="guitar-list" role="list">
                  {archived.map(card)}
                </ul>
              </details>
            )}
          </>
        )}
        {live}
      </main>
      {dialog}
    </div>
  )
}

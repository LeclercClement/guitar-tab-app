import { useEffect, useId, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import './App.css'
import {
  bySong,
  describeSong,
  drawReplay,
  dueLabel,
  isReplayed,
  nextBox,
  playedLabel,
  replaceInPlan,
  replayList,
  replayOrder,
  filterSongs,
  formatBytes,
  groupFiles,
  importSummary,
  importedSong,
  missingSongs,
  monogram,
  nextStatus,
  parseYoutubeUrl,
  planImport,
  plural,
  songHash,
  songIdFromHash,
  songLabel,
  statusLabel,
  tintIndex,
  toStoredFile,
  type ReplayPlan,
  type Song,
  type StatusFilter,
} from './library.ts'
import { clearAll, clearUnsaved, copyFile, loadGuitars, loadReplayPlan, loadSongs, removeFiles, removeSong, saveGuitar, saveReplayPlan, saveSong, setAgain, setPlayed, unsavedCount, unsavedGuitarIds, unsavedIds, updateSong } from './storage.ts'
import { applyBackup, backupFileName, buildBackup, latestBackupFile, parseBackup, type Backup } from './backup.ts'
import SongView, { AgainIcon } from './SongView.tsx'
import GuitarsView, { GuitarIcon } from './Guitars.tsx'
import Dashboard, { ChartIcon } from './Dashboard.tsx'
import { applyGuitarBackup, guitarsHash, guitarsRoute, unsavedText, type Guitar } from './guitars.ts'
import { usePreview } from './Preview.tsx'
import { registerServiceWorker } from './update.ts'
import { blockSync, disableSync, enableSync, startSync, subscribeSync, syncedAt, syncNow, syncStatus } from './sync.ts'

const canPickFolder = typeof HTMLInputElement !== 'undefined' && 'webkitdirectory' in HTMLInputElement.prototype
const selectedKey = 'selectedSong'
const installDismissedKey = 'installHintDismissed'
const lastSyncKey = 'settingsSyncedAt' // dernier export ou dernière sauvegarde appliquée sur cet appareil
const dashboardHash = '#pratique'
const reminderDismissedKey = 'unsavedReminderDismissed' // nombre de morceaux et guitares modifiés à la fermeture du rappel

const texts = {
  noSongs: 'Aucun morceau trouvé dans ce dossier. Choisissez le dossier Guitare, organisé en Artiste/Morceau.',
  noSpace: 'Espace insuffisant sur cet appareil. Libérez de la place ou exportez les vidéos en 720p, puis réimportez.',
  unknownSong: 'Ce morceau n’est plus dans la bibliothèque.',
  noFolderPicker: 'Ce navigateur ne permet pas de choisir un dossier. Mettez à jour l’iPad vers iPadOS 18.4 ou plus récent.',
  installIpad: 'Pour garder vos morceaux sur l’iPad, ajoutez l’appli à l’écran d’accueil : Partager, puis « Sur l’écran d’accueil ».',
  wrongFolder: 'Aucun morceau retiré : ce dossier n’a aucun morceau en commun avec l’appli. Vérifiez que vous avez choisi le dossier Guitare.',
  statusError: 'L’état du morceau n’a pas pu être enregistré.',
  playedError: 'La date de lecture n’a pas pu être enregistrée.',
  saved: 'Réglages sauvegardés. Gardez le fichier à la racine du dossier Guitare dans iCloud Drive : ils seront restaurés si vous réinstallez l’appli.',
  badBackup: 'Fichier de sauvegarde illisible : réglages non restaurés.',
  installMac: 'Pour garder vos morceaux sur ce Mac, ajoutez l’appli au Dock : Fichier, puis « Ajouter au Dock ».',
  syncToken: 'La synchronisation est arrêtée : GitHub refuse le jeton (expiré ou révoqué).',
  tokenRefused: 'GitHub refuse ce jeton. Vérifiez qu’il a la permission Gists en lecture et écriture.',
  enableFailed: 'Activation impossible pour l’instant. Vérifiez la connexion, puis réessayez.',
}

const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
function syncText(status: ReturnType<typeof syncStatus>, at: number | null) {
  if (status === 'syncing') return 'Synchronisation…'
  if (status === 'offline') return 'En attente du réseau : les modifications partiront au retour de la connexion.'
  if (status === 'error') return 'La dernière synchronisation a échoué. Nouvel essai à la prochaine modification.'
  if (status === 'token') return texts.syncToken
  return at ? `Synchronisé à ${timeFormat.format(at)}.` : 'Synchronisé.'
}

interface Progress {
  doneFiles: number
  totalFiles: number
  doneBytes: number
  totalBytes: number
  current: string
  cancelling?: boolean
}

const filters: [StatusFilter, string][] = [
  ['all', 'Tous'],
  ['todo', 'À travailler'],
  ['learning', 'En cours'],
  ['done', 'Terminés'],
  ['later', 'Plus tard'],
]

// Rond d'état au trait : vide, à moitié plein, plein avec une coche, horloge (plus tard). La forme change, pas seulement la couleur.
function StatusIcon({ status, size }: { status: Song['status']; size: number }) {
  const maskId = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      {status === 'done' && (
        // La coche est découpée dans le rond : elle prend la couleur du fond, en clair comme en sombre.
        <mask id={maskId}>
          <rect width="22" height="22" fill="#fff" />
          <path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      )}
      <circle cx="11" cy="11" r="10" fill={status === 'done' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" mask={status === 'done' ? `url(#${maskId})` : undefined} />
      {status === 'learning' && <path d="M11 1a10 10 0 0 1 0 20z" fill="currentColor" />}
      {status === 'later' && <path d="M11 6v5l3.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

// Icône « Tous » : trois traits de liste, au trait comme StatusIcon.
const ListIcon = () => (
  <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true">
    <path d="M4 6h14M4 11h14M4 16h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="icon-button close-button" aria-label="Fermer" onClick={onClick}>
      <CloseIcon />
    </button>
  )
}

const InfoIcon = () => (
  <svg className="banner-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 7.5v.01" />
  </svg>
)

const WarningIcon = () => (
  <svg className="banner-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3.5L2.5 20h19z" />
    <path d="M12 10v4.5M12 17.5v.01" />
  </svg>
)

// Deux flèches opposées : « Autre morceau ».
const SwapIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />
  </svg>
)

const doneText = (n: number) => (n === 1 ? 'C’est joué.' : `Les ${n} sont joués.`)

const sortSongs = (songs: Song[]) => songs.sort(bySong)

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

function App() {
  const [songs, setSongs] = useState<Song[] | null>(null)
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(selectedKey))
  const [progress, setProgress] = useState<Progress | null>(null)
  const [notice, setNotice] = useState<{ text: string; alert?: boolean } | null>(null)
  const [installHint, setInstallHint] = useState(false)
  const [usage, setUsage] = useState<number>()
  const [reminderDismissed, setReminderDismissed] = useState(() => Number(localStorage.getItem(reminderDismissedKey)))
  // Le morceau ouvert vient de l'adresse (#morceau=…) : Précédent, ⌘[ et le rechargement fonctionnent.
  const [openId, setOpenId] = useState(() => songIdFromHash(location.hash))
  // Page « Mes guitares » (#guitares, ou #guitares/<id> pour une guitare) : null sur la bibliothèque.
  const [route, setRoute] = useState(() => guitarsRoute(location.hash))
  // Page « Ma pratique » (#pratique).
  const [dashboard, setDashboard] = useState(() => location.hash === dashboardHash)
  const artistRef = useRef<string | null>(null) // artiste touché sur Ma pratique : sa section s'affiche au retour
  const [guitars, setGuitars] = useState<Guitar[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  // Recherche et filtre : gardés tant que l'appli est ouverte, jamais enregistrés.
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  // Morceaux marqués depuis le dernier changement de recherche ou de filtre : ils restent à leur place.
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [announce, setAnnounce] = useState('')
  // Plan « À rejouer », retenu sur l'appareil.
  const [plan, setPlanState] = useState(loadReplayPlan)
  const [now] = useState(Date.now) // durées « Joué il y a… » : en jours, l'heure du lancement suffit
  const setPlan = (next: ReplayPlan) => {
    saveReplayPlan(next)
    setPlanState(next)
  }
  const searchRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef<HTMLButtonElement>(null)
  const preview = usePreview((song) => open(song))
  const cancelRef = useRef(false)
  // Morceaux disparus proposés au retrait ; la réponse du <dialog> résout la promesse d'askRemove.
  const [missing, setMissing] = useState<Song[] | null>(null)
  const removeDialogRef = useRef<HTMLDialogElement>(null)
  const answerRef = useRef<(remove: boolean) => void>(undefined)
  // Nouvelle version prête (service worker en attente) : la fonction qui l'active, ou null.
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null)

  useEffect(() => registerServiceWorker((apply) => setApplyUpdate(() => apply)), [])

  // Synchro entre appareils : les réglages reçus d'ailleurs sont relus depuis le stockage.
  const sync = useSyncExternalStore(subscribeSync, syncStatus)
  const syncDialogRef = useRef<HTMLDialogElement>(null)
  const [syncError, setSyncError] = useState('')
  const [enabling, setEnabling] = useState(false)

  useEffect(() => {
    if (!missing) return
    removeDialogRef.current!.returnValue = '' // sinon Échap reprend la réponse d'une ouverture précédente
    removeDialogRef.current?.showModal()
  }, [missing])

  function askRemove(list: Song[]) {
    setMissing(list)
    return new Promise<boolean>((resolve) => (answerRef.current = resolve))
  }

  // Échap donne returnValue '' : traité comme Garder. missing reste posé jusqu'à la fin des retraits (bloque ⌘O).
  function onRemoveDialogClose() {
    answerRef.current?.(removeDialogRef.current?.returnValue === 'remove')
  }

  const refreshUsage = () => navigator.storage?.estimate?.().then((e) => setUsage(e.usage), () => {})

  // Sur Safari, le stockage n'est vraiment persistant qu'une fois l'appli installée.
  async function checkPersistence() {
    const persisted = await navigator.storage?.persist?.().catch(() => false)
    if (!isStandalone() && !localStorage.getItem(installDismissedKey)) setInstallHint(!persisted)
  }

  async function reloadSongs() {
    const loaded = sortSongs(await loadSongs())
    setSongs(loaded)
    refreshUsage()
    if (loaded.length) checkPersistence()
  }

  const reloadGuitars = async () => setGuitars(await loadGuitars())

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- chargement asynchrone depuis IndexedDB, au lancement seulement
    reloadSongs().catch(() => setSongs([]))
    reloadGuitars().catch(() => {})
  }, [])

  useEffect(
    () =>
      startSync(() => {
        reloadSongs().catch(() => {})
        reloadGuitars().catch(() => {})
        setPlanState(loadReplayPlan())
      }),
    [],
  )

  // Au lancement, la liste défile jusqu'au morceau retenu.
  const loaded = songs !== null
  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [loaded])

  // Au lancement : nouvelle liste s'il n'y en a pas ou si la précédente était entièrement cochée.
  useEffect(() => {
    if (!songs || (plan && !replayList(songs, plan).every((s) => isReplayed(s, plan)))) return
    // oxlint-disable-next-line react/set-state-in-effect -- tirage au lancement, une fois la bibliothèque chargée
    setPlan(drawReplay(songs, Date.now()))
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, une fois la bibliothèque chargée
  }, [loaded])

  // Les lignes complétées (morceau sorti des Terminés ou retiré) sont retenues : elles ne bougent plus quand on coche.
  const replay = songs && plan ? replayList(songs, plan) : []
  const replayIds = replay.map((s) => s.id).join('\n')
  const importing = progress !== null || missing !== null
  useEffect(() => blockSync(importing), [importing])
  useEffect(() => {
    // Pas avant le chargement de la bibliothèque ni pendant un import : la liste serait vide et le plan effacé.
    if (!songs || importing) return
    if (!plan || replayIds === plan.ids.join('\n')) return
    // Recalage fait pareil sur chaque appareil : pas une modification à synchroniser.
    const next = { ...plan, ids: replayIds ? replayIds.split('\n') : [] }
    saveReplayPlan(next, false)
    // oxlint-disable-next-line react/set-state-in-effect -- retient les lignes complétées dans localStorage
    setPlanState(next)
  }, [replayIds, plan, songs, importing])

  useEffect(() => {
    const onNavigate = () => {
      setOpenId(songIdFromHash(location.hash))
      setRoute(guitarsRoute(location.hash))
      setDashboard(location.hash === dashboardHash)
    }
    // popstate suffit : il est aussi émis quand l'adresse change d'ancre (Précédent, saisie dans la barre).
    window.addEventListener('popstate', onNavigate)
    return () => window.removeEventListener('popstate', onNavigate)
  }, [])

  const openSong = songs?.find((s) => s.id === openId)

  // Adresse vers un morceau inconnu : retour à la liste avec un message.
  useEffect(() => {
    if (songs === null || openId === null || openSong) return
    history.replaceState(null, '', location.pathname + location.search)
    // oxlint-disable-next-line react/set-state-in-effect -- dépend de la bibliothèque chargée de façon asynchrone
    setOpenId(null)
    setNotice({ text: texts.unknownSong, alert: true })
  }, [songs, openId, openSong])

  // Au retour à la liste, la ligne du morceau reprend le focus.
  useEffect(() => {
    if (openId === null) selectedRef.current?.focus()
  }, [openId])


  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'o' && !importing && openId === null && !route && canPickFolder) {
        event.preventDefault()
        inputRef.current?.click()
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f' && searchRef.current && openId === null && !route) {
        event.preventDefault()
        searchRef.current.focus()
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && !event.repeat && !document.querySelector('dialog[open]') && !importing && openId === null && (songs?.length || guitars.length)) {
        event.preventDefault()
        saveBackup()
      } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'p' && openId === null && !route && !dashboard && songs?.length) {
        event.preventDefault()
        openDashboard()
      } else if (event.key === 'Escape' && importing) {
        cancelImport()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- saveBackup ne dépend que de songs et guitars
  }, [importing, openId, songs, route, guitars, dashboard])

  function cancelImport() {
    cancelRef.current = true
    setProgress((p) => p && { ...p, cancelling: true })
  }

  function onFilesChosen(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = '' // permet de rechoisir le même dossier
    if (files.length) runImport(files)
  }

  async function runImport(files: File[]) {
    const groups = groupFiles(files)
    if (!groups.length) return setNotice({ text: texts.noSongs, alert: true })
    setNotice(null)
    const known = new Map(songs?.map((s) => [s.id, s]))
    const failed: string[] = []

    // Avant toute copie : retrait, après confirmation, des morceaux dont le dossier a disparu.
    const { missing: gone, wrongFolder } = missingSongs(songs ?? [], groups)
    const notRemoved: string[] = []
    let removed = 0
    if (gone.length && (await askRemove(gone))) {
      for (const song of gone) {
        try {
          await removeSong(song)
          removed++
        } catch {
          notRemoved.push(song.id)
        }
      }
      await reloadSongs().catch(() => {}) // un morceau retiré n'est plus ouvrable pendant la copie
    }
    if (gone.length) setMissing(null)

    // Réglages sauvegardés : restaurés pour les morceaux ajoutés par cet import et, si le fichier est plus récent
    // que la dernière synchronisation de cet appareil, pour les morceaux connus non modifiés ici depuis le dernier export.
    let backup: Backup = {}
    let savedGuitars: Guitar[] = []
    let badBackup = false
    const backupFile = latestBackupFile(files)
    if (backupFile) {
      try {
        ;({ songs: backup, guitars: savedGuitars } = parseBackup(await backupFile.text()))
      } catch {
        badBackup = true
      }
    }
    let restored = 0
    let synced: Song[] = []
    let guitarsToRestore: Guitar[] = []
    if (backupFile && !badBackup && backupFile.lastModified > Number(localStorage.getItem(lastSyncKey) ?? 0)) {
      synced = applyBackup(groups.flatMap((g) => known.get(g.id) ?? []), backup, unsavedIds()) // pas les morceaux retirés
      guitarsToRestore = applyGuitarBackup(guitars, savedGuitars, unsavedGuitarIds())
      for (const song of synced) Object.assign(known.get(song.id)!, song) // même objet que la liste : updateSong pendant la copie le garde
    }

    // Ce qui a changé depuis le dernier import, et les fichiers à recopier.
    const plans = []
    for (const group of groups) {
      const old = known.get(group.id)
      let youtubeUrl: string | undefined
      if (group.youtube) {
        try {
          youtubeUrl = parseYoutubeUrl(await group.youtube.text())
        } catch {
          youtubeUrl = old?.youtubeUrl
          failed.push(`${group.id}/${group.youtube.name}`)
        }
      }
      const plan = planImport(group, old, youtubeUrl)
      if (!plan.unchanged) plans.push({ group, old, youtubeUrl, ...plan })
    }

    const totalFiles = plans.reduce((n, p) => n + p.toCopy.length, 0)
    const totalBytes = plans.reduce((n, p) => n + p.toCopy.reduce((b, f) => b + f.size, 0), 0)
    let doneFiles = 0
    let doneBytes = 0
    let added = 0
    let updated = 0
    cancelRef.current = false
    setProgress({ doneFiles, totalFiles, doneBytes, totalBytes, current: '' })

    const notRemovedText = notRemoved.length ? ` Impossible de retirer : ${notRemoved.join(', ')}.` : ''
    let noSpace = false
    try {
      for (const song of synced) await saveSong(known.get(song.id)!)
      restored += synced.length
      for (const guitar of guitarsToRestore) await saveGuitar(guitar)
      if (guitarsToRestore.length) await reloadGuitars()
      // Heure du fichier, pas de l'appareil : une sauvegarde plus récente arrivée en retard par iCloud sera appliquée.
      if (synced.length || guitarsToRestore.length) localStorage.setItem(lastSyncKey, String(backupFile!.lastModified))
      // Un morceau n'est enregistré qu'une fois tous ses fichiers copiés : Annuler garde les morceaux complets.
      songs: for (const { group, old, all, youtubeUrl, toCopy, stale } of plans) {
        const failedHere = new Set<File>() // supprimés par le Worker en cas d'échec
        const pending = new Set(toCopy)
        for (const file of toCopy) {
          if (cancelRef.current) break songs
          const update = (written: number) =>
            setProgress((p) => p && { ...p, doneFiles, doneBytes: doneBytes + written, current: group.id })
          update(0)
          try {
            await copyFile(group, file, update)
          } catch (error) {
            failedHere.add(file)
            if ((error as DOMException).name === 'QuotaExceededError') {
              noSpace = true
              break
            }
            failed.push(`${group.id}/${file.name}`)
          } finally {
            pending.delete(file)
          }
          doneFiles++
          doneBytes += file.size
          update(0)
        }
        if (stale.length) await removeFiles(group, stale)
        // Les métadonnées ne décrivent que ce qui est réellement dans l'OPFS : un fichier non tenté garde son ancienne version.
        const files = all.flatMap((f) =>
          failedHere.has(f) ? [] : pending.has(f) ? (old?.files.filter((o) => o.name === f.name) ?? []) : [toStoredFile(f)],
        )
        const saved = old ? undefined : Object.hasOwn(backup, group.id) ? backup[group.id] : undefined
        await saveSong(importedSong(group, old ?? saved, files, youtubeUrl))
        if (saved && Object.keys(saved).length) restored++
        if (old) updated++
        else added++
        if (noSpace) break
      }
      if (noSpace) {
        setNotice({ text: texts.noSpace + notRemovedText, alert: true })
      } else {
        let text = importSummary(added, updated, removed, cancelRef.current)
        if (wrongFolder) text += ` ${texts.wrongFolder}`
        text += notRemovedText
        if (failed.length) text += ` Fichiers illisibles, non importés : ${failed.join(', ')}.`
        if (restored) text += ` Réglages restaurés pour ${plural(restored, 'morceau', 'morceaux')}.`
        if (guitarsToRestore.length) text += ` ${plural(guitarsToRestore.length, 'guitare restaurée', 'guitares restaurées')}.`
        if (badBackup) text += ` ${texts.badBackup}`
        setNotice({ text, alert: notRemoved.length > 0 || wrongFolder || badBackup })
      }
    } catch (error) {
      setNotice({ text: `L’import a échoué : ${(error as Error).message}${notRemovedText}`, alert: true })
    } finally {
      setProgress(null)
      await reloadSongs().catch(() => {})
    }
  }

  function search(text: string, status = filter) {
    setQuery(text)
    setFilter(status)
    setKept(new Set())
  }

  async function cycleStatus(song: Song) {
    const previous = song.status
    const status = nextStatus(previous)
    const previousAt = song.statusAt
    const apply = (value: Song['status'], at: number | undefined) => setSongs((list) => list && list.map((s) => (s.id === song.id ? { ...s, status: value, statusAt: at } : s)))
    apply(status, previousAt) // la date arrive avec l'enregistrement
    setKept((ids) => new Set(ids).add(song.id))
    setAnnounce(`${song.name} : ${statusLabel(status)}.`)
    try {
      await updateSong(song, () => ({ status, statusAt: Date.now() }))
      apply(status, song.statusAt)
    } catch {
      apply(previous, previousAt)
      setNotice({ text: texts.statusError, alert: true })
    }
  }

  // Case « Joué » (played) ou « À revoir » (again) d'une ligne : affichée tout de suite, enregistrée ensuite.
  async function togglePlayed(song: Song, played: boolean, again?: boolean) {
    const previous = { playedAt: song.playedAt, box: song.box }
    const apply = (value: Pick<Song, 'playedAt' | 'box'>) => setSongs((list) => list && list.map((s) => (s.id === song.id ? { ...s, ...value } : s)))
    apply(again === undefined ? { playedAt: played ? Date.now() : undefined, box: played ? nextBox(song.box, false) : undefined } : { box: again ? 0 : nextBox(undefined, false) }) // remplacé par les vraies valeurs dès l'enregistrement
    const allDone = again === undefined && played && replay.every((s) => s.id === song.id || isReplayed(s, plan!))
    try {
      const saved = await (again === undefined ? setPlayed(song, played) : setAgain(song, again))
      apply(saved)
      setAnnounce(
        played
          ? `${song.name} : ${again ? 'à revoir' : 'joué'}, ${dueLabel({ ...song, ...saved }).toLowerCase()}.${allDone ? ` ${doneText(replay.length)}` : ''}`
          : `${song.name} : date précédente remise.`,
      )
    } catch {
      apply(previous)
      setNotice({ text: texts.playedError, alert: true })
    }
  }

  function replaceReplay(index: number) {
    const next = replaceInPlan(songs!, plan!, index)
    setAnnounce(`${songs!.find((s) => s.id === next.ids[index])!.name} remplace ${replay[index].name}.`)
    setPlan(next)
  }

  function open(song: Song) {
    setSelectedId(song.id)
    localStorage.setItem(selectedKey, song.id)
    if (!notice?.alert) setNotice(null)
    history.pushState({ fromList: true }, '', songHash(song.id))
    setOpenId(song.id)
  }

  function openGuitars(id?: string) {
    history.pushState({ fromList: true }, '', guitarsHash(id))
    setRoute({ id: id ?? null })
  }

  function openDashboard() {
    history.pushState({ fromList: true }, '', dashboardHash)
    setDashboard(true)
  }

  function closeDashboard() {
    if ((history.state as { fromList?: boolean } | null)?.fromList) history.back()
    else history.replaceState(null, '', location.pathname + location.search)
    setDashboard(false)
  }

  // Retour d'une guitare vers la liste des guitares, ou de la liste vers la bibliothèque.
  function closeGuitars() {
    const target = route?.id ? guitarsHash() : location.pathname + location.search
    if ((history.state as { fromList?: boolean } | null)?.fromList) history.back()
    else history.replaceState(null, '', target)
    setRoute(route?.id ? { id: null } : null)
  }

  // Revient à l'entrée précédente si c'est la liste, sinon remplace l'adresse : jamais d'entrée en double.
  function closeSong() {
    if ((history.state as { fromList?: boolean } | null)?.fromList) history.back()
    else history.replaceState(null, '', location.pathname + location.search)
    setOpenId(null) // sans attendre popstate : un second appui ne revient pas deux fois en arrière
  }

  // Flèches haut et bas pour passer d'une ligne à l'autre.
  function onListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('.song')]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = buttons[index + (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : NaN)]
    if (index < 0 || !next) return
    event.preventDefault()
    next.focus()
  }

  // Saut vers un artiste depuis la barre latérale : la section défile en haut, sa première carte prend le focus.
  function goToArtist(index: number) {
    document.getElementById(`artist-${index}`)?.scrollIntoView({ block: 'start' })
    document.querySelector<HTMLButtonElement>(`[aria-labelledby="artist-${index}"] .song`)?.focus({ preventScroll: true })
  }

  async function confirmClear() {
    dialogRef.current?.close()
    try {
      await clearAll()
      localStorage.removeItem(selectedKey)
      clearUnsaved()
      resetReminder()
      setSelectedId(null)
      setNotice(null)
    } catch (error) {
      setNotice({ text: `L’effacement a échoué : ${(error as Error).message}`, alert: true })
    }
    await reloadSongs().catch(() => {})
  }

  function resetReminder() {
    localStorage.removeItem(reminderDismissedKey)
    setReminderDismissed(0)
  }

  // Aucun await avant share() : Safari exige un geste récent de l'utilisateur.
  function saveBackup() {
    menuRef.current?.hidePopover?.()
    const fail = (error: Error) => setNotice({ text: `La sauvegarde a échoué : ${error.message}.`, alert: true })
    const done = () => {
      if (sync === 'off') clearUnsaved(true) // sinon la liste sert encore à la synchro
      localStorage.setItem(lastSyncKey, String(Date.now()))
      resetReminder()
      setNotice({ text: texts.saved })
    }
    try {
      const file = new File([buildBackup(songs ?? [], guitars)], backupFileName, { type: 'application/json' })
      if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        navigator.share({ files: [file] }).then(done, (error: Error) => error.name !== 'AbortError' && fail(error))
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = backupFileName
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      done()
    } catch (error) {
      fail(error as Error)
    }
  }

  function openSyncDialog() {
    menuRef.current?.hidePopover?.()
    setSyncError('')
    syncDialogRef.current?.showModal()
  }

  async function submitToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const token = String(new FormData(event.currentTarget).get('token')).trim()
    setEnabling(true)
    setSyncError('')
    const result = await enableSync(token)
    setEnabling(false)
    if (result === 'ok') syncDialogRef.current?.close()
    else setSyncError(result === 'token' ? texts.tokenRefused : texts.enableFailed)
  }

  function dismissReminder() {
    localStorage.setItem(reminderDismissedKey, String(unsaved + unsavedGuitars))
    setReminderDismissed(unsaved + unsavedGuitars)
  }

  function dismissInstallHint() {
    localStorage.setItem(installDismissedKey, '1')
    setInstallHint(false)
  }

  const hasSongs = !!songs?.length
  const unsaved = unsavedCount() // relu à chaque rendu : SongView et le rond d'état passent par updateSong
  const unsavedGuitars = unsavedGuitarIds().length
  // Les guitares n'existent que dans le navigateur : le rappel vient dès la première modification.
  const reminder = !importing && sync === 'off' && (unsaved >= 5 || unsavedGuitars > 0) && unsaved + unsavedGuitars > reminderDismissed && (
    <div className="banner">
      <InfoIcon />
      <p>{unsavedText(unsaved, unsavedGuitars)}</p>
      <button className="text-button" onClick={saveBackup}>
        Sauvegarder
      </button>
      <CloseButton onClick={dismissReminder} />
    </div>
  )
  const syncAlert = sync === 'token' && !importing && (
    <div className="banner banner-error">
      <WarningIcon />
      <p>{texts.syncToken}</p>
      <button className="text-button" onClick={openSyncDialog}>
        Renouveler
      </button>
    </div>
  )
  // Les morceaux sont déjà triés par artiste : une section commence à chaque changement d'artiste.
  const sections: { artist: string; songs: Song[] }[] = []
  const shown = songs && filterSongs(songs, query, filter)
  const visible = songs?.filter((s) => kept.has(s.id) || shown!.includes(s)) ?? []
  const filtering = !!query.trim() || filter !== 'all'
  for (const song of visible) {
    if (sections.at(-1)?.artist !== song.artist) sections.push({ artist: song.artist, songs: [] })
    sections.at(-1)!.songs.push(song)
  }

  const replayDone = replay.length > 0 && replay.every((s) => isReplayed(s, plan!))
  const canReplace = replayOrder(songs ?? []).length > replay.length

  // Retour de Ma pratique sur un artiste : sa section, une fois la liste affichée sans filtre.
  useEffect(() => {
    if (dashboard || artistRef.current === null) return
    const index = sections.findIndex((section) => section.artist === artistRef.current)
    artistRef.current = null
    if (index >= 0) goToArtist(index)
  })

  if (openSong) return <SongView key={openSong.id} song={openSong} onBack={closeSong} />
  if (dashboard && songs)
    return (
      <Dashboard
        songs={songs}
        onBack={closeDashboard}
        onOpen={open}
        onFilter={(status) => {
          search('', status)
          closeDashboard()
        }}
        onArtist={(artist) => {
          search('', 'all')
          artistRef.current = artist
          closeDashboard()
        }}
        banner={syncAlert || reminder}
      />
    )
  if (route) return <GuitarsView guitars={guitars} guitarId={route.id} onBack={closeGuitars} onOpen={openGuitars} onChanged={reloadGuitars} banner={syncAlert || reminder} />
  if (openId !== null && songs === null) return null // la bibliothèque se charge

  return (
    <div className="app">
      <header className="bar">
        <div className="column bar-content">
          <h1>Morceaux</h1>
          {hasSongs && (
            <button className="icon-button more-button" aria-label="Ma pratique" title="Ma pratique (⇧⌘P)" aria-keyshortcuts="Meta+Shift+P" onClick={openDashboard}>
              <ChartIcon />
            </button>
          )}
          <button className="icon-button more-button" aria-label="Mes guitares" title="Mes guitares" onClick={() => openGuitars()}>
            <GuitarIcon />
          </button>
          {hasSongs && canPickFolder && (
            <button className="reimport-button" aria-keyshortcuts="Meta+O" disabled={importing} onClick={() => inputRef.current?.click()}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.6-6.4" />
                <path d="M21 4v5h-5" />
              </svg>
              Réimporter
            </button>
          )}
          <button className="icon-button more-button" popoverTarget="menu" aria-label="Plus d’options" disabled={importing}>
            <svg width="18" height="4" viewBox="0 0 18 4" fill="currentColor" aria-hidden="true">
              <circle cx="2" cy="2" r="2" />
              <circle cx="9" cy="2" r="2" />
              <circle cx="16" cy="2" r="2" />
            </svg>
          </button>
          <div id="menu" popover="auto" ref={menuRef} className="menu">
            <button className="menu-item" onClick={openSyncDialog}>
              Synchronisation…
            </button>
            {(hasSongs || guitars.length > 0) && (
              <button className="menu-item" aria-keyshortcuts="Meta+S" onClick={saveBackup}>
                Sauvegarder les réglages…
              </button>
            )}
            {hasSongs && (
              <button
                className="menu-item destructive-text"
                onClick={() => {
                  menuRef.current?.hidePopover()
                  dialogRef.current?.showModal()
                }}
              >
                Tout effacer…
              </button>
            )}
          </div>
        </div>
      </header>

      {/* webkitdirectory posé à chaque montage : l'input est recréé au retour d'un morceau */}
      <input type="file" multiple hidden ref={(el) => { inputRef.current = el; el?.setAttribute('webkitdirectory', '') }} onChange={onFilesChosen} />

      <main className="column content">
        <div role="status">
          {applyUpdate && !importing && (
            <div className="banner">
<InfoIcon />
              <p>Une nouvelle version est prête.</p>
              <button className="text-button" onClick={applyUpdate}>
                Mettre à jour
              </button>
              <CloseButton onClick={() => setApplyUpdate(null)} />
            </div>
          )}
        </div>
        <div role="status">
          {notice && !notice.alert && (
            <div className="banner">
<InfoIcon />
              <p>{notice.text}</p>
              <CloseButton onClick={() => setNotice(null)} />
            </div>
          )}
        </div>
        <div role="alert">
          {notice?.alert && (
            <div className="banner banner-error">
<WarningIcon />
              <p>{notice.text}</p>
              <CloseButton onClick={() => setNotice(null)} />
            </div>
          )}
        </div>
        {installHint && !importing && (
          <div className="banner">
<InfoIcon />
            <p>{navigator.maxTouchPoints > 1 ? texts.installIpad : texts.installMac}</p>
            <CloseButton onClick={dismissInstallHint} />
          </div>
        )}

        {syncAlert}
        {reminder}

        {progress ? (
          <section className="progress" aria-labelledby="progress-title">
            <h2 id="progress-title">Import en cours…</h2>
            <progress max={progress.totalBytes || 1} value={progress.doneBytes} aria-labelledby="progress-title" />
            <p>
              {plural(progress.doneFiles, 'fichier', 'fichiers')} sur {progress.totalFiles} ·{' '}
              {formatBytes(progress.doneBytes)} sur {formatBytes(progress.totalBytes)}
            </p>
            <p className="secondary">{progress.current}</p>
            <button className="text-button" onClick={cancelImport} disabled={progress.cancelling}>
              Annuler
            </button>
          </section>
        ) : songs === null ? null : hasSongs ? (
          <>
            <div className="search">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                placeholder="Rechercher un artiste ou un morceau"
                aria-label="Rechercher un artiste ou un morceau"
                aria-keyshortcuts="Meta+F"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && search('')}
              />
            </div>
            <nav className="sidebar" aria-label="Bibliothèque">
              <div className="segmented filter" role="radiogroup" aria-label="Afficher">
                {filters.map(([value, label]) => (
                  <label key={value} title={label}>
                    <input type="radio" name="status-filter" checked={filter === value} onChange={() => search(query, value)} />
                    {value === 'all' ? <ListIcon /> : <StatusIcon status={value === 'todo' ? undefined : value} size={16} />}
                    <span className="filter-label">{label}</span>
                    <span className="count" aria-hidden="true">
                      {filterSongs(songs, query, value).length}
                    </span>
                  </label>
                ))}
              </div>
              {!!sections.length && (
                <div className="artists">
                  <h2 className="sidebar-title">Artistes</h2>
                  {sections.map((section, index) => (
                    <button key={section.artist} className="artist" onClick={() => goToArtist(index)}>
                      <span className="monogram" data-tint={tintIndex(section.artist)} aria-hidden="true">
                        {monogram(section.artist || 'Sans artiste')}
                      </span>
                      <span className="artist-name">{section.artist || 'Sans artiste'}</span>
                      <span className="count" aria-hidden="true">
                        {section.songs.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <button className="artist sidebar-guitars" onClick={openDashboard}>
                <span className="monogram" aria-hidden="true">
                  <ChartIcon size={18} />
                </span>
                <span className="artist-name">Ma pratique</span>
              </button>
              <button className="artist sidebar-guitars" onClick={() => openGuitars()}>
                <span className="monogram" aria-hidden="true">
                  <GuitarIcon size={18} />
                </span>
                <span className="artist-name">Mes guitares</span>
              </button>
            </nav>
            <p className="visually-hidden" aria-live="polite">
              {announce}
            </p>
            {!filtering && !importing && replay.length > 0 && (
              <section className="replay" aria-labelledby="replay-title">
                <header className="replay-header">
                  <div>
                    <h2 id="replay-title">À rejouer</h2>
                    <p className="replay-caption">{replayDone ? doneText(replay.length) : 'Des morceaux terminés à reprendre.'}</p>
                  </div>
                  {replayDone && (
                    <button className="text-button" onClick={() => setPlan(drawReplay(songs, Date.now()))}>
                      Nouvelle liste
                    </button>
                  )}
                </header>
                <ul role="list">
                  {replay.map((song, index) => {
                    const played = isReplayed(song, plan!)
                    return (
                      <li key={song.id} className="replay-row">
                        <label className="replay-check">
                          <input type="checkbox" className="visually-hidden" checked={played} aria-label={`Joué : ${song.name}`} onChange={(e) => togglePlayed(song, e.target.checked)} />
                          <StatusIcon status={played ? 'done' : undefined} size={24} />
                        </label>
                        <button className="replay-open" onClick={() => open(song)}>
                          <span className="replay-name">{song.name}</span>
                          <span className="replay-detail">
                            {song.artist || 'Sans artiste'} · {played ? dueLabel(song) : playedLabel(song.playedAt, now)}
                          </span>
                        </button>
                        {played ? (
                          <button className="text-button replay-other" aria-pressed={song.box === 0} aria-label={`À revoir : ${song.name}`} title="À revoir" onClick={() => togglePlayed(song, true, song.box !== 0)}>
                            <AgainIcon />
                            <span className="replay-other-label">À revoir</span>
                          </button>
                        ) : (
                          canReplace && (
                            <button className="text-button replay-other" aria-label={`Autre morceau à la place de ${song.name}`} title="Autre morceau" onClick={() => replaceReplay(index)}>
                              <SwapIcon />
                              <span className="replay-other-label">Autre morceau</span>
                            </button>
                          )
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
            {!visible.length && (
              <section className="empty empty-results">
                <h2>Aucun morceau ne correspond</h2>
                <p className="secondary">Essayez un autre nom ou un autre état.</p>
                <button className="text-button" onClick={() => search('', 'all')}>
                  Tout afficher
                </button>
              </section>
            )}
            <div onKeyDown={onListKeyDown}>
              {sections.map((section, index) => (
                <section key={section.artist} className="section">
                  <h2 id={`artist-${index}`} className="section-title">
                    {section.artist || 'Sans artiste'}
                  </h2>
                  <ul className="songs" role="list" aria-labelledby={`artist-${index}`}>
                    {section.songs.map((song) => {
                      const selected = song.id === selectedId
                      const gestures = preview.bind(song)
                      return (
                        <li key={song.id} {...gestures.card}>
                          <button
                            className="song"
                            aria-current={selected || undefined}
                            ref={selected ? selectedRef : undefined}
                            {...gestures.song}
                          >
                            <span className="monogram" data-tint={tintIndex(song.artist)} aria-hidden="true">
                              {monogram(song.name)}
                            </span>
                            <span className="song-text">
                              <span className="song-name">{song.name}</span>
                              {song.status === 'done' && <span className="song-played">{playedLabel(song.playedAt, now)}</span>}
                              <span className="badges">
                                {describeSong(song)
                                  .split(' · ')
                                  .filter(Boolean)
                                  .map((badge) => (
                                    <span key={badge} className="badge">
                                      {badge}
                                    </span>
                                  ))}
                              </span>
                            </span>
                          </button>
                          <button
                            className="status"
                            data-status={song.status ?? 'todo'}
                            aria-label={`État : ${statusLabel(song.status)}`}
                            title={`État : ${statusLabel(song.status)}. Toucher pour passer à ${statusLabel(nextStatus(song.status))}`}
                            onClick={() => cycleStatus(song)}
                          >
                            <span className="status-pill">
                              <StatusIcon status={song.status} size={14} />
                              {statusLabel(song.status)}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <footer className="secondary footer">
              {filtering ? `${plural(visible.length, 'morceau', 'morceaux')} sur ${songs.length}` : plural(songs.length, 'morceau', 'morceaux')}
              {usage !== undefined && ` · ${formatBytes(usage)} utilisés`}
            </footer>
          </>
        ) : (
          <section className="empty">
            <div className="empty-icon" aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <h2>Aucun morceau pour l’instant</h2>
            <p className="secondary">
              Dans iCloud Drive, créez un dossier Guitare, puis un dossier par artiste et un sous-dossier par
              morceau : tablatures (PDF, Guitar Pro), une vidéo ou un fichier youtube.txt.
            </p>
            {canPickFolder ? (
              <button className="filled-button" onClick={() => inputRef.current?.click()}>
                Importer le dossier Guitare
              </button>
            ) : (
              <p className="banner banner-error">
                <WarningIcon />
                {texts.noFolderPicker}
              </p>
            )}
            <pre className="tree" aria-label="Exemple d’organisation">
              {'Guitare/\n  Eagles/\n    Hotel California/\n      Hotel California.gp\n      Hotel California - solo.pdf\n      Hotel California.mp4\n      youtube.txt'}
            </pre>
          </section>
        )}
      </main>
      {preview.bubble}

      <dialog ref={dialogRef} aria-labelledby="clear-title" className="confirm">
        <h2 id="clear-title">Effacer tous les morceaux ?</h2>
        <p className="secondary">Les fichiers restent dans iCloud Drive.</p>
        <div className="confirm-actions">
          <button className="text-button" onClick={() => dialogRef.current?.close()}>
            Annuler
          </button>
          <button className="filled-button destructive" onClick={confirmClear}>
            Tout effacer
          </button>
        </div>
      </dialog>

      <dialog ref={syncDialogRef} aria-labelledby="sync-title" className="confirm sheet">
        <h2 id="sync-title">Synchronisation</h2>
        <p className="secondary">
          Mêmes réglages sur le Mac et l’iPad : états, repères, réglages des lecteurs, métronome, plan de travail et
          guitares. Les fichiers des morceaux restent sur chaque appareil.
        </p>
        {sync === 'off' || sync === 'token' ? (
          <form onSubmit={submitToken}>
            <label className="field">
              Jeton GitHub (permission Gists)
              <input name="token" type="password" required autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="github_pat_…" />
            </label>
            <a className="link" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
              Créer un jeton sur GitHub
            </a>
            <p role="alert" className="sync-error">
              {syncError}
            </p>
            <div className="confirm-actions">
              <button type="button" className="text-button" onClick={() => syncDialogRef.current?.close()}>
                Annuler
              </button>
              <button className="filled-button" disabled={enabling}>
                {enabling ? 'Activation…' : sync === 'token' ? 'Remplacer le jeton' : 'Activer'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <p role="status" className="sync-state">
              {syncText(sync, syncedAt())}
            </p>
            <div className="confirm-actions">
              <button className="text-button" disabled={sync === 'syncing'} onClick={() => syncNow()}>
                Synchroniser
              </button>
              <button className="filled-button" onClick={() => syncDialogRef.current?.close()}>
                OK
              </button>
            </div>
            <button className="text-button destructive-text sync-disable" onClick={disableSync}>
              Désactiver la synchronisation
            </button>
          </>
        )}
      </dialog>

      <dialog ref={removeDialogRef} aria-labelledby="remove-title" className="confirm" onClose={onRemoveDialogClose}>
        {missing && (
          <form method="dialog">
            <h2 id="remove-title">
              {missing.length > 1
                ? `${missing.length} morceaux ne sont plus dans le dossier Guitare`
                : '1 morceau n’est plus dans le dossier Guitare'}
            </h2>
            <p className="secondary">
              {missing.length > 1 ? 'Leurs' : 'Ses'} repères seront perdus. Les fichiers restent dans iCloud Drive.
            </p>
            <ul className="confirm-list">
              {missing.map((song) => (
                <li key={song.id}>{songLabel(song)}</li>
              ))}
            </ul>
            <div className="confirm-actions">
              <button className="text-button" value="keep" autoFocus>
                Garder
              </button>
              <button className="filled-button destructive" value="remove">
                Retirer de l’appli
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  )
}

export default App

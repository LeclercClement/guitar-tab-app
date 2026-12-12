// Copie un fichier importé dans l'OPFS, en flux, sans le charger en mémoire.
// shortcut: on écrit avec createSyncAccessHandle (Worker), seul moyen d'écrire dans l'OPFS sur
// Safari avant la version 26 (createWritable n'y existe pas) ; on pourra passer à createWritable
// sur le fil principal quand iPadOS 26 sera le minimum.

interface SyncAccessHandle {
  write(buffer: Uint8Array, options: { at: number }): number
  truncate(size: number): void
  flush(): void
  close(): void
}

const progressStep = 4_000_000 // octets entre deux messages de progression
const post = (data: object) => (self as unknown as Worker).postMessage(data)

self.onmessage = async (event: MessageEvent<{ dirs: string[]; file: File }>) => {
  const { dirs, file } = event.data
  let handle: SyncAccessHandle | undefined
  let folder: FileSystemDirectoryHandle | undefined
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    folder = await navigator.storage.getDirectory()
    for (const dir of dirs) folder = await folder.getDirectoryHandle(dir, { create: true })
    const fileHandle = await folder.getFileHandle(file.name, { create: true })
    handle = await (fileHandle as unknown as { createSyncAccessHandle(): Promise<SyncAccessHandle> }).createSyncAccessHandle()
    handle.truncate(0)
    reader = file.stream().getReader()
    let at = 0
    let posted = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      at += handle.write(value, { at })
      if (at - posted >= progressStep) {
        post({ written: at })
        posted = at
      }
    }
    handle.flush()
    handle.close()
    post({ done: true })
  } catch (error) {
    // Un fichier tronqué ne doit pas rester : on le supprime (l'ancienne version est déjà écrasée).
    handle?.close()
    reader?.cancel().catch(() => {})
    await folder?.removeEntry(file.name).catch(() => {})
    post({ error: (error as Error).name || 'Error' })
  }
}

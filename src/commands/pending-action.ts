export const MARKDOWN_EXPORT_COMMAND = "export-markdown" as const
export const PDF_EXPORT_COMMAND = "export-pdf" as const

export type PendingAction = typeof MARKDOWN_EXPORT_COMMAND | typeof PDF_EXPORT_COMMAND

const PENDING_ACTION_KEY = "pendingAction"

export interface SessionStorageArea {
  get(keys: string): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove(keys: string): Promise<void>
}

export interface PendingActionStore {
  set(action: PendingAction): Promise<void>
  consume(): Promise<PendingAction | null>
  clear(): Promise<void>
}

export interface CommandDeps {
  store: PendingActionStore
  openPopup: () => Promise<void>
}

export function isPendingAction(value: unknown): value is PendingAction {
  return value === MARKDOWN_EXPORT_COMMAND || value === PDF_EXPORT_COMMAND
}

export function createSessionPendingActionStore(area: SessionStorageArea): PendingActionStore {
  return {
    async set(action) {
      await area.set({ [PENDING_ACTION_KEY]: action })
    },
    async consume() {
      const stored = await area.get(PENDING_ACTION_KEY)
      if (!(PENDING_ACTION_KEY in stored)) return null
      await area.remove(PENDING_ACTION_KEY)
      const value = stored[PENDING_ACTION_KEY]
      return isPendingAction(value) ? value : null
    },
    async clear() {
      await area.remove(PENDING_ACTION_KEY)
    },
  }
}

export async function handleCommand(command: string, deps: CommandDeps): Promise<boolean> {
  if (!isPendingAction(command)) return false
  const pendingWrite = deps.store.set(command)
  try {
    await deps.openPopup()
  } catch (error) {
    await pendingWrite.catch(() => {})
    await deps.store.clear().catch(() => {})
    throw error
  }
  await pendingWrite
  return true
}

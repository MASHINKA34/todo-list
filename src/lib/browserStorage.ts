export interface StorageAccess {
  storage: Storage | null
  /** Почему localStorage недоступен (например, запрещены cookie или режим инкогнито в старом Safari). */
  error?: unknown
}

/** Само обращение к `window.localStorage` может бросить SecurityError, поэтому доступ - только через эту функцию. */
export function getLocalStorage(): StorageAccess {
  try {
    const storage = window.localStorage
    const probeKey = 'todo-list/probe'
    storage.setItem(probeKey, '1')
    storage.removeItem(probeKey)
    return { storage }
  } catch (error) {
    return { storage: null, error }
  }
}

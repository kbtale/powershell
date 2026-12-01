import { ref, computed } from 'vue'

const STORAGE_KEY = 'ps-docs-toolkit-v1'
const items = ref([])
let hydrated = false

function loadFromStorage() {
  if (hydrated || typeof window === 'undefined') return
  hydrated = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        items.value = parsed.filter((entry) => entry && typeof entry.id === 'string')
      }
    }
  } catch {
    items.value = []
  }
}

function saveToStorage() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value))
  } catch {
  }
}

export function useToolkit() {
  loadFromStorage()

  const count = computed(() => items.value.length)

  const isSaved = (id) => items.value.some((entry) => entry.id === id)

  const toggleItem = (script) => {
    if (!script?.id) return
    if (isSaved(script.id)) {
      items.value = items.value.filter((entry) => entry.id !== script.id)
    } else {
      items.value = [
        {
          id: script.id,
          title: script.title || script.id,
          category: script.category || '',
          riskLevel: script.riskLevel || 'safe',
          requiresAdmin: Boolean(script.requiresAdmin),
          savedAt: new Date().toISOString(),
        },
        ...items.value,
      ]
    }
    saveToStorage()
  }

  const removeItem = (id) => {
    items.value = items.value.filter((entry) => entry.id !== id)
    saveToStorage()
  }

  const clearAll = () => {
    items.value = []
    saveToStorage()
  }

  const exportToolkit = () => {
    if (typeof window === 'undefined') return
    const payload = JSON.stringify(items.value, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'powershell-toolkit.json'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return {
    items,
    count,
    isSaved,
    toggleItem,
    removeItem,
    clearAll,
    exportToolkit,
  }
}

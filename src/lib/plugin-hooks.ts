const REGISTRY_KEY = Symbol.for("hollowpoint.medusa-plugin-hooks")

type HookRegistry = Map<string, unknown>

function registry(): HookRegistry {
  const globalRef = globalThis as typeof globalThis & {
    [REGISTRY_KEY]?: HookRegistry
  }
  if (!globalRef[REGISTRY_KEY]) {
    globalRef[REGISTRY_KEY] = new Map()
  }
  return globalRef[REGISTRY_KEY]
}

export const HOOK_NAMES = {
  legacyOrderHistory: "hollowpoint.legacyOrderHistory",
  gdprLegacy: "hollowpoint.gdprLegacy",
  gdprAnalytics: "hollowpoint.gdprAnalytics",
} as const

export function registerPluginHook<T>(name: string, hook: T): void {
  registry().set(name, hook)
}

export function getPluginHook<T>(name: string): T | null {
  return (registry().get(name) as T | undefined) ?? null
}

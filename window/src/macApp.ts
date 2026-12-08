// Alpha's Mac app around this page, when there is one (desktop/), known by Tauri's own bridge.
export const inMacApp = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

// A command of the Mac app's: only the core's pages in its own window may call one
// (desktop/capabilities/core.json).
export function macCall<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const bridge = (
    window as unknown as {
      __TAURI_INTERNALS__: { invoke: (c: string, a?: Record<string, unknown>) => Promise<T> }
    }
  ).__TAURI_INTERNALS__
  return bridge.invoke(command, args)
}

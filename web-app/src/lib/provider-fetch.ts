import { fetch as httpFetch } from '@tauri-apps/plugin-http'

/**
 * Requests to model servers from the desktop app, sent without an `Origin`.
 *
 * `@tauri-apps/plugin-http` labels every request `tauri://localhost`, as a
 * browser would. Servers that guard against web pages (Splash on another
 * machine, for one) then refuse the app with "Origin tauri://localhost is not
 * allowed", although any other native client gets through. An empty `Origin`
 * makes the plugin leave the header out. One set by the caller, such as a
 * provider's custom header, is kept.
 */
export const providerFetch: typeof globalThis.fetch = (input, init) => {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined)
  )
  if (!headers.has('Origin')) headers.set('Origin', '')
  return httpFetch(input, { ...init, headers })
}

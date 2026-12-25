/** The app's public name and links, in one place. */
const repoUrl = 'https://github.com/Kietto03/Bobigo2.0app'

export const BRAND = {
  /** The desktop app. */
  appName: 'Bobigo Studio',
  /** The assistant the user talks to (and the robot on screen). */
  assistantName: 'Bobigo',
  repoUrl,
  docsUrl: `${repoUrl}#readme`,
  releasesUrl: `${repoUrl}/releases`,
  issuesUrl: `${repoUrl}/issues/new`,
  releasesApiUrl: 'https://api.github.com/repos/Kietto03/Bobigo2.0app/releases',
} as const

/** Bobigo speaks Vietnamese first; Settings > General changes it. */
export const DEFAULT_LANGUAGE: Language = 'vn'

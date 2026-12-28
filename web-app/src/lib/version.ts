import { isDev } from './utils'

export const isNightly = VERSION.includes('-')
export const isBeta = VERSION.includes('beta')
export const isProd = !isNightly && !isBeta && !isDev()

/**
 * Whether the agent surface is shown: folders in chats and projects, artifacts,
 * skills and agent settings. Jane keeps it to nightly builds; Bobigo Studio
 * ships it in every build.
 */
export const isCoworkEnabled = () => true

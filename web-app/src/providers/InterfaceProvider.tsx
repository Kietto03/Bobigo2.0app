import { useEffect } from 'react'
import {
  applyAccentColorToDOM,
  useInterfaceSettings,
} from '@/hooks/useInterfaceSettings'

/**
 * InterfaceProvider ensures interface settings are applied on every page load
 * This component should be mounted at the root level of the application
 */
export function InterfaceProvider() {
  const { fontSize, accentColor } = useInterfaceSettings()

  // Apply interface settings on mount and when they change
  useEffect(() => {
    // Apply font size
    document.documentElement.style.setProperty('--font-size-base', fontSize)
  }, [fontSize])

  // The palette's light and dark colours both live in CSS, so a mode change
  // needs nothing here.
  useEffect(() => {
    applyAccentColorToDOM(accentColor)
  }, [accentColor])

  return null
}

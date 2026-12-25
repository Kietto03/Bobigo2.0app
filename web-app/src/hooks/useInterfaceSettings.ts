import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { localStorageKey } from '@/constants/localStorage'
import { backendStorage } from '@/lib/backendStorage'
import {
  getDefaultNotificationPosition,
  isNotificationPosition,
  type NotificationPosition,
} from '@/utils/toastPlacement'

export type FontSize = '14px' | '15px' | '16px' | '18px' | '20px'

/**
 * Bobigo's themes. The colours themselves live in index.css, keyed by
 * `data-palette` and the light/dark mode; `swatch` is only for the picker.
 */
export const ACCENT_COLORS = [
  { name: 'Bobigo', value: 'bobigo', swatch: { light: '#e11d48', dark: '#ef233c' } },
  { name: 'Indigo', value: 'indigo', swatch: { light: '#4f5bd5', dark: '#6d7bff' } },
  { name: 'Evergreen', value: 'evergreen', swatch: { light: '#0f7a51', dark: '#22c98a' } },
  { name: 'Amethyst', value: 'amethyst', swatch: { light: '#8b45d8', dark: '#b06bff' } },
  { name: 'Porcelain', value: 'porcelain', swatch: { light: '#2f6bff', dark: '#4d80ff' } },
] as const

export type AccentColorValue = (typeof ACCENT_COLORS)[number]['value']
const DEFAULT_ACCENT_COLOR: AccentColorValue = 'bobigo'

const isAccentColor = (value: unknown): value is AccentColorValue =>
  ACCENT_COLORS.some((c) => c.value === value)

export const applyAccentColorToDOM = (color: string) => {
  document.documentElement.dataset.palette = isAccentColor(color)
    ? color
    : DEFAULT_ACCENT_COLOR
}

export const MESSAGE_ZOOM_LEVELS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]
const defaultMessageZoom = 1

export const sanitizeMessageZoom = (zoom: unknown): number => {
  if (typeof zoom !== 'number' || !Number.isFinite(zoom)) {
    return defaultMessageZoom
  }
  return MESSAGE_ZOOM_LEVELS.reduce((nearest, level) =>
    Math.abs(level - zoom) < Math.abs(nearest - zoom) ? level : nearest
  )
}

const stepMessageZoom = (current: number, direction: 1 | -1): number => {
  const levels =
    direction === 1 ? MESSAGE_ZOOM_LEVELS : [...MESSAGE_ZOOM_LEVELS].reverse()
  const from = sanitizeMessageZoom(current)
  return (
    levels.find((level) =>
      direction === 1 ? level > from : level < from
    ) ?? from
  )
}

export type RunNotificationSettings = {
  enabled: boolean
  onFinish: boolean
  onError: boolean
  onApproval: boolean
  onCancel: boolean
}

const defaultRunNotifications: RunNotificationSettings = {
  enabled: true,
  onFinish: true,
  onError: true,
  onApproval: true,
  onCancel: false,
}

interface InterfaceSettingsState {
  runNotifications: RunNotificationSettings
  fontSize: FontSize
  messageZoom: number
  accentColor: AccentColorValue
  notificationPosition: NotificationPosition
  showTokenSpeed: boolean
  coloredUserBubble: boolean
  renderHtmlArtifacts: boolean
  autoGenerateTitle: boolean
  setFontSize: (size: FontSize) => void
  zoomInMessages: () => void
  zoomOutMessages: () => void
  resetMessageZoom: () => void
  setAccentColor: (color: AccentColorValue) => void
  setNotificationPosition: (position: NotificationPosition) => void
  setShowTokenSpeed: (show: boolean) => void
  setColoredUserBubble: (colored: boolean) => void
  setRenderHtmlArtifacts: (render: boolean) => void
  setAutoGenerateTitle: (auto: boolean) => void
  setRunNotifications: (patch: Partial<RunNotificationSettings>) => void
  resetInterface: () => void
}

type InterfaceSettingsPersistedSlice = Omit<
  InterfaceSettingsState,
  | 'resetInterface'
  | 'setFontSize'
  | 'zoomInMessages'
  | 'zoomOutMessages'
  | 'resetMessageZoom'
  | 'setAccentColor'
  | 'setNotificationPosition'
  | 'setShowTokenSpeed'
  | 'setColoredUserBubble'
  | 'setRenderHtmlArtifacts'
  | 'setAutoGenerateTitle'
  | 'setRunNotifications'
>

export const fontSizeOptions = [
  { label: 'Small', value: '14px' as FontSize },
  { label: 'Medium', value: '16px' as FontSize },
  { label: 'Large', value: '18px' as FontSize },
  { label: 'Extra Large', value: '20px' as FontSize },
]

// Default interface settings
const defaultFontSize: FontSize = '16px'

const createDefaultInterfaceValues = (): InterfaceSettingsPersistedSlice => {
  return {
    fontSize: defaultFontSize,
    messageZoom: defaultMessageZoom,
    accentColor: DEFAULT_ACCENT_COLOR,
    notificationPosition: getDefaultNotificationPosition(),
    showTokenSpeed: true,
    coloredUserBubble: true,
    renderHtmlArtifacts: false,
    autoGenerateTitle: true,
    runNotifications: { ...defaultRunNotifications },
  }
}

const interfaceStorage = createJSONStorage<InterfaceSettingsPersistedSlice>(
  () => backendStorage
)

export const useInterfaceSettings = create<InterfaceSettingsState>()(
  persist<
    InterfaceSettingsState,
    [],
    [],
    InterfaceSettingsPersistedSlice
  >(
    (set) => {
      const defaultState = createDefaultInterfaceValues()
      return {
        ...defaultState,
        resetInterface: () => {
          // Reset font size
          document.documentElement.style.setProperty(
            '--font-size-base',
            defaultFontSize
          )

          // Reset accent color preset
          applyAccentColorToDOM(DEFAULT_ACCENT_COLOR)

          // Update state
          set({
            fontSize: defaultFontSize,
            messageZoom: defaultMessageZoom,
            accentColor: DEFAULT_ACCENT_COLOR,
            notificationPosition: getDefaultNotificationPosition(),
            showTokenSpeed: true,
            coloredUserBubble: true,
            renderHtmlArtifacts: false,
            autoGenerateTitle: true,
            runNotifications: { ...defaultRunNotifications },
          })
        },

        setAccentColor: (color: AccentColorValue) => {
          if (!isAccentColor(color)) return

          applyAccentColorToDOM(color)
          set({ accentColor: color })
        },

        setFontSize: (size: FontSize) => {
          // Update CSS variable
          document.documentElement.style.setProperty('--font-size-base', size)
          // Update state
          set({ fontSize: size })
        },

        zoomInMessages: () =>
          set((state) => ({ messageZoom: stepMessageZoom(state.messageZoom, 1) })),

        zoomOutMessages: () =>
          set((state) => ({
            messageZoom: stepMessageZoom(state.messageZoom, -1),
          })),

        resetMessageZoom: () => set({ messageZoom: defaultMessageZoom }),

        setNotificationPosition: (position) => {
          if (!isNotificationPosition(position)) return
          set({ notificationPosition: position })
        },

        setShowTokenSpeed: (show) => {
          set({ showTokenSpeed: show })
        },

        setColoredUserBubble: (colored) => {
          set({ coloredUserBubble: colored })
        },

        setRenderHtmlArtifacts: (render) => {
          set({ renderHtmlArtifacts: render })
        },

        setAutoGenerateTitle: (auto) => {
          set({ autoGenerateTitle: auto })
        },

        setRunNotifications: (patch) => {
          set((state) => ({
            runNotifications: { ...state.runNotifications, ...patch },
          }))
        },
      }
    },
    {
      name: localStorageKey.settingInterface,
      storage: interfaceStorage,
      skipHydration: true,
      partialize: (state) => ({
        fontSize: state.fontSize,
        messageZoom: state.messageZoom,
        accentColor: state.accentColor,
        notificationPosition: state.notificationPosition,
        showTokenSpeed: state.showTokenSpeed,
        coloredUserBubble: state.coloredUserBubble,
        renderHtmlArtifacts: state.renderHtmlArtifacts,
        autoGenerateTitle: state.autoGenerateTitle,
        runNotifications: state.runNotifications,
      }),
      // Apply settings when hydrating from storage
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Migrate old font size value '15px' to '16px'
          if ((state.fontSize as FontSize) === '15px') {
            state.fontSize = '16px'
          }

          // Apply font size from storage
          document.documentElement.style.setProperty(
            '--font-size-base',
            state.fontSize
          )

          state.messageZoom = sanitizeMessageZoom(state.messageZoom)

          // Apply accent color preset
          if (!isAccentColor(state.accentColor)) {
            state.accentColor = DEFAULT_ACCENT_COLOR
          }
          applyAccentColorToDOM(state.accentColor)

          if (
            !state.notificationPosition ||
            !isNotificationPosition(state.notificationPosition)
          ) {
            state.notificationPosition = getDefaultNotificationPosition()
          }

          if (typeof state.showTokenSpeed !== 'boolean') {
            state.showTokenSpeed = true
          }

          state.runNotifications = {
            ...defaultRunNotifications,
            ...state.runNotifications,
          }

          if (typeof state.coloredUserBubble !== 'boolean') {
            state.coloredUserBubble = true
          }

          if (typeof state.renderHtmlArtifacts !== 'boolean') {
            state.renderHtmlArtifacts = false
          }

          if (typeof state.autoGenerateTitle !== 'boolean') {
            state.autoGenerateTitle = true
          }
        }

        // Return the state to be used for hydration
        return state
      },
    }
  )
)

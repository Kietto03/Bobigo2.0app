import { useCallback, useMemo } from 'react'
import { toast } from 'sonner'
import { useModelProvider } from '@/hooks/useModelProvider'
import { isLocalProvider } from '@/lib/utils'

/**
 * Whether the selected model may use tools, which folder access needs. Models
 * on a server the user added start without the flag because nothing reports it,
 * so the user can turn it on. Models run by the app are read from their own
 * chat template, and stay as detected.
 */
export function useModelTools() {
  const model = useModelProvider((s) => s.selectedModel)
  const providerName = useModelProvider((s) => s.selectedProvider)
  const supported = !!model?.capabilities?.includes('tools')
  const canEnable =
    !!model && !supported && !!providerName && !isLocalProvider(providerName)

  const enable = useCallback(() => {
    const { selectedModel, getProviderByName, updateProvider } =
      useModelProvider.getState()
    const provider = getProviderByName(providerName)
    if (!selectedModel || !provider) return
    updateProvider(providerName, {
      models: provider.models.map((m) =>
        m.id === selectedModel.id
          ? {
              ...m,
              capabilities: [...new Set([...(m.capabilities ?? []), 'tools'])],
              // Same mark the model editor leaves, so a refresh keeps it.
              _userConfiguredCapabilities: true,
            }
          : m
      ),
    })
  }, [providerName])

  return useMemo(
    () => ({ model, supported, canEnable, enable }),
    [model, supported, canEnable, enable]
  )
}

/** Says why a folder cannot be added, with the way out when there is one. */
export function offerModelTools(
  tools: Pick<ReturnType<typeof useModelTools>, 'model' | 'canEnable' | 'enable'>,
  t: (key: string, options?: Record<string, unknown>) => string
) {
  if (!tools.canEnable) {
    toast.info(t('common:conversationScope.folderUnsupported'))
    return
  }
  toast.info(t('bobigo:projectFolder.toolsOff', { model: tools.model?.id }), {
    action: {
      label: t('bobigo:projectFolder.enableTools'),
      onClick: tools.enable,
    },
  })
}

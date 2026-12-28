import { Button } from '@/components/ui/button'
import { useModelTools } from '@/hooks/useModelTools'
import { useTranslation } from '@/i18n/react-i18next-compat'

/**
 * Shown beside an attached folder while the selected model has tools off, and
 * so cannot reach it. Offers to turn them on when that is the user's call.
 */
export function ModelToolsNotice() {
  const { t } = useTranslation()
  const { model, supported, canEnable, enable } = useModelTools()
  if (!model || supported) return null
  return (
    <div
      role="status"
      className="my-2 flex flex-wrap items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm"
    >
      <span className="min-w-0 flex-1">
        {t(
          canEnable
            ? 'bobigo:projectFolder.toolsOff'
            : 'bobigo:projectFolder.toolsUnsupported',
          { model: model.id }
        )}
      </span>
      {canEnable && (
        <Button size="sm" onClick={enable}>
          {t('bobigo:projectFolder.enableTools')}
        </Button>
      )}
    </div>
  )
}

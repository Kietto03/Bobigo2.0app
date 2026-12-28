import { Folder, FolderPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ModelToolsNotice } from '@/containers/ModelToolsNotice'
import { useServiceHub } from '@/hooks/useServiceHub'
import { useThreadManagement } from '@/hooks/useThreadManagement'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { supportsCowork } from '@/lib/coworkSync'
import { isCoworkEnabled } from '@/lib/version'
import type { ThreadFolder } from '@/services/projects/types'

/** The folder on this computer that a project's new chats work in. */
export function ProjectFolder({ project }: { project: ThreadFolder }) {
  const { t } = useTranslation()
  const serviceHub = useServiceHub()
  const { setFolderPath } = useThreadManagement()
  if (!supportsCowork() || !isCoworkEnabled()) return null

  const save = (path: string | undefined) =>
    setFolderPath(project.id, path).catch(() => toast.error(t('common:error')))
  const pick = async () => {
    const picked = await serviceHub.dialog().open({ directory: true })
    if (typeof picked === 'string') await save(picked)
  }
  const open = () =>
    serviceHub
      .opener()
      .openPath(project.path!)
      .catch(() => toast.error(t('common:workspace.unavailable')))

  return (
    <div className="border-b border-border p-4" data-testid="project-folder">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">{t('bobigo:projectFolder.title')}</h3>
          {project.path ? (
            <button
              type="button"
              onClick={open}
              title={project.path}
              className="mt-1.5 flex max-w-full items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <Folder className="size-4 shrink-0" />
              <span className="truncate font-mono text-xs">{project.path}</span>
            </button>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {t('bobigo:projectFolder.empty')}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          {project.path && (
            <Button variant="ghost" size="sm" onClick={() => void save(undefined)}>
              {t('common:workspace.detach')}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void pick()}>
            {!project.path && <FolderPlus className="size-4" />}
            {t(project.path ? 'common:workspace.change' : 'common:workspace.attach')}
          </Button>
        </div>
      </div>
      {project.path && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('bobigo:projectFolder.note')}
        </p>
      )}
      {project.path && <ModelToolsNotice />}
    </div>
  )
}

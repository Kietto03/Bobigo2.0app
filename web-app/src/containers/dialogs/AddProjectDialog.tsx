import { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useThreadManagement } from '@/hooks/useThreadManagement'
import { useAssistant } from '@/hooks/useAssistant'
import { AssistantAvatar } from '@/components/AssistantAvatar'
import { toast } from 'sonner'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { ChevronDown, FolderPlus, Plus } from 'lucide-react'
import { useServiceHub } from '@/hooks/useServiceHub'
import { supportsCowork } from '@/lib/coworkSync'
import { basenameOf } from '@/lib/coworkPreview'
import { isCoworkEnabled } from '@/lib/version'
import AddEditAssistant from './AddEditAssistant'

interface AddProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingKey: string | null
  initialData?: {
    id: string
    name: string
    updated_at: number
    assistantId?: string
  }
  /** `path` only for a new project created from a folder. */
  onSave: (
    name: string,
    assistantId?: string,
    path?: string
  ) => Promise<void> | void
}

export default function AddProjectDialog({
  open,
  onOpenChange,
  editingKey,
  initialData,
  onSave,
}: AddProjectDialogProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(initialData?.name || '')
  const [selectedAssistantId, setSelectedAssistantId] = useState<string | undefined>(initialData?.assistantId)
  const { folders } = useThreadManagement()
  const { assistants, addAssistant } = useAssistant()
  const [addAssistantDialogOpen, setAddAssistantDialogOpen] = useState(false)

  const [path, setPath] = useState<string>()
  const serviceHub = useServiceHub()
  // A project that exists changes its folder on its own page.
  const canPickFolder = !editingKey && supportsCowork() && isCoworkEnabled()
  const pickFolder = async () => {
    const picked = await serviceHub.dialog().open({ directory: true })
    if (typeof picked !== 'string') return
    setPath(picked)
    setName((current) => current.trim() || basenameOf(picked))
  }

  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  const selectedAssistant = assistants.find((a) => a.id === selectedAssistantId)

  useEffect(() => {
    if (open) {
      setName(initialData?.name || '')
      setSelectedAssistantId(initialData?.assistantId)
      setPath(undefined)
    }
  }, [open, initialData])

  const handleSave = async () => {
    if (savingRef.current || !name.trim()) return

    const trimmedName = name.trim()

    // Check for duplicate names (excluding current project when editing)
    const isDuplicate = folders.some(
      (folder) =>
        folder.name.toLowerCase() === trimmedName.toLowerCase() &&
        folder.id !== editingKey
    )

    if (isDuplicate) {
      toast.warning(t('projects.addProjectDialog.alreadyExists', { projectName: trimmedName }))
      return
    }

    // The ref also blocks reentrant submissions before React renders disabled controls.
    savingRef.current = true
    setSaving(true)
    try {
      if (path) await onSave(trimmedName, selectedAssistantId, path)
      else await onSave(trimmedName, selectedAssistantId)
      if (editingKey) {
        toast.success(t('projects.addProjectDialog.updateSuccess', { projectName: trimmedName }))
      } else {
        toast.success(t('projects.addProjectDialog.createSuccess', { projectName: trimmedName }))
      }
      setName('')
      setSelectedAssistantId(undefined)
    } catch {
      toast.error(t('common:error'))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const handleCancel = () => {
    if (savingRef.current) return
    onOpenChange(false)
    setName('')
    setSelectedAssistantId(undefined)
  }

  // Check if the button should be disabled
  const hasChanged = editingKey
    ? name.trim() !== initialData?.name || selectedAssistantId !== initialData?.assistantId
    : true
  const isButtonDisabled = saving || !name.trim() || (editingKey && !hasChanged)

  return (
    <>
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!savingRef.current) onOpenChange(nextOpen)
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editingKey ? t('projects.addProjectDialog.editTitle') : t('projects.addProjectDialog.createTitle')}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Input
              disabled={saving}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('projects.addProjectDialog.namePlaceholder')}
              className="mt-1"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isButtonDisabled) {
                  handleSave()
                }
              }}
            />
          </div>
          {canPickFolder && (
            <div>
              <span className="mb-1.5 block text-sm font-medium">
                {t('bobigo:projectFolder.title')}
              </span>
              <Button
                disabled={saving}
                variant="outline"
                className="w-full justify-start rounded-md"
                title={path}
                onClick={() => void pickFolder()}
              >
                <FolderPlus className="size-4 shrink-0 text-muted-foreground" />
                <span className={path ? 'min-w-0 truncate' : 'text-muted-foreground'}>
                  {path ?? t('bobigo:projectFolder.pick')}
                </span>
              </Button>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t('bobigo:projectFolder.note')}
              </p>
            </div>
          )}
          <div>
            <label className="text-sm font-medium mb-1.5 block">
              {t('projects.addProjectDialog.assistant')}
            </label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  disabled={saving}
                  variant="outline"
                  className="w-full justify-between rounded-md"
                >
                  {selectedAssistant ? (
                    <div className="flex min-w-0 items-center gap-2 leading-5">
                      <AssistantAvatar avatar={selectedAssistant.avatar} />
                      <span className="min-w-0 truncate">{selectedAssistant.name}</span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">
                      {t('projects.addProjectDialog.selectAssistant')}
                    </span>
                  )}
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
                <DropdownMenuItem
                  onSelect={() => setSelectedAssistantId(undefined)}
                >
                  <span className="text-muted-foreground">
                    {t('projects.addProjectDialog.noAssistant')}
                  </span>
                </DropdownMenuItem>
                {assistants.map((assistant) => (
                  <DropdownMenuItem
                    key={assistant.id}
                    onSelect={() => setSelectedAssistantId(assistant.id)}
                  >
                    <div className="flex min-w-0 items-center gap-2 leading-5">
                      <AssistantAvatar avatar={assistant.avatar} />
                      <span className="min-w-0 truncate">{assistant.name}</span>
                    </div>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => setAddAssistantDialogOpen(true)}
                >
                  <div className="flex min-w-0 items-center gap-2 leading-5">
                    <Plus className="size-4 shrink-0" />
                    <span>{t('projects.addProjectDialog.addAssistant')}</span>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <DialogFooter>
          <Button size="sm" variant="ghost" onClick={handleCancel} disabled={saving}>
            {t('cancel')}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={Boolean(isButtonDisabled)}>
            {editingKey ? t('projects.addProjectDialog.updateButton') : t('projects.addProjectDialog.createButton')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AddEditAssistant
      open={addAssistantDialogOpen}
      onOpenChange={setAddAssistantDialogOpen}
      editingKey={null}
      onSave={async (assistant) => {
        await addAssistant(assistant)
        setSelectedAssistantId(assistant.id)
      }}
    />
  </>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { useLocation } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { offerModelTools, useModelTools } from '@/hooks/useModelTools'
import { useServiceHub } from '@/hooks/useServiceHub'
import { isTemporaryChatSearch } from '@/constants/chat'
import { supportsCowork } from '@/lib/coworkSync'
import { isCoworkEnabled } from '@/lib/version'

/**
 * The folder half of a home-style draft (home and project pages). The folder is
 * route-local intent: the chat the draft creates starts with it attached
 * (see useChatFolder for a folder on an existing chat), it never carries over
 * to the next draft, and a temporary chat ignores it (it keeps no workspace).
 * A project's own folder is where each of its drafts starts; picking another
 * or detaching it changes that one draft only.
 */
export function useFolderDraft(projectFolder?: string) {
  const { t } = useTranslation()
  const serviceHub = useServiceHub()
  const tools = useModelTools()
  // undefined: untouched, so the project's folder applies. null: detached.
  const [picked, setFolder] = useState<string | null>()
  const folder = picked === undefined ? (projectFolder ?? null) : picked
  const searchStr = useLocation({ select: (location) => location.searchStr })
  const isTemporaryChat = isTemporaryChatSearch(searchStr)
  // Folders need the desktop host; the browser build never offers one, and
  // builds without the agent tools have nothing to run on it.
  const available = supportsCowork() && isCoworkEnabled()
  const activeFolder = available && !isTemporaryChat ? folder : null

  const attach = useCallback(async () => {
    if (isTemporaryChat) {
      toast.info(t('common:conversationScope.temporary'))
      return
    }
    if (!tools.model) {
      toast.info(t('common:conversationScope.folderSelectModel'))
      return
    }
    if (!tools.supported) {
      offerModelTools(tools, t)
      return
    }
    const picked = await serviceHub.dialog().open({ directory: true })
    if (typeof picked !== 'string') return
    setFolder(picked)
  }, [isTemporaryChat, tools, serviceHub, t])

  const detach = useCallback(() => setFolder(null), [])
  const reset = useCallback(() => setFolder(undefined), [])

  return useMemo(
    () => ({
      available,
      folder: activeFolder,
      attach: () => void attach(),
      detach,
      reset,
    }),
    [available, activeFolder, attach, detach, reset]
  )
}

import { useState } from 'react'
import { Star } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AvatarEmoji } from '@/containers/AvatarEmoji'
import { usePictureOf } from '@/hooks/useTeam'
import { useAssistant } from '@/hooks/useAssistant'
import { useTranslation } from '@/i18n/react-i18next-compat'
import type { Squad } from '@/lib/team'
import { cn } from '@/lib/utils'

/** Members besides the lead; each one adds a model call and fills the context. */
export const MAX_MEMBERS = 5

/** Creates or edits a squad. Mount it only while open: it reads `squad` once. */
export function SquadDialog({
  squad,
  onClose,
  onSave,
}: {
  squad?: Squad
  onClose: () => void
  onSave: (squad: Squad) => void
}) {
  const { t } = useTranslation()
  const assistants = useAssistant((s) => s.assistants)
  const pictureOf = usePictureOf()
  const exists = (id: string) => assistants.some((a) => a.id === id)
  const [name, setName] = useState(squad?.name ?? '')
  const [emoji, setEmoji] = useState(squad?.emoji ?? '🏢')
  const [description, setDescription] = useState(squad?.description ?? '')
  const [leadId, setLeadId] = useState(squad && exists(squad.leadId) ? squad.leadId : '')
  const [memberIds, setMemberIds] = useState(squad?.memberIds.filter(exists) ?? [])

  const full = memberIds.length >= MAX_MEMBERS
  const toggle = (id: string) => {
    if (id === leadId) setLeadId('')
    else if (memberIds.includes(id)) setMemberIds(memberIds.filter((m) => m !== id))
    else if (!leadId) setLeadId(id)
    else if (!full) setMemberIds([...memberIds, id])
  }
  const makeLead = (id: string) => {
    // The old lead stays on the team, in the seat the new one leaves.
    const rest = memberIds.filter((m) => m !== id)
    setMemberIds(leadId && leadId !== id && rest.length < MAX_MEMBERS ? [leadId, ...rest] : rest)
    setLeadId(id)
  }
  const valid = name.trim() !== '' && leadId !== '' && memberIds.length > 0

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(squad ? 'bobigo:squad.form.edit' : 'bobigo:squad.form.new')}</DialogTitle>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            className="w-14 text-center"
            aria-label={t('bobigo:squad.form.emoji')}
            value={emoji}
            maxLength={8}
            onChange={(e) => setEmoji(e.target.value)}
          />
          <Input
            autoFocus
            aria-label={t('bobigo:squad.form.name')}
            placeholder={t('bobigo:squad.form.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Input
          aria-label={t('bobigo:squad.form.description')}
          placeholder={t('bobigo:squad.form.description')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div>
          <h3 className="font-medium">{t('bobigo:squad.form.people')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('bobigo:squad.form.leadHint', { max: MAX_MEMBERS })}
          </p>
        </div>
        <ul className="space-y-1">
          {assistants.map((a) => {
            const isLead = a.id === leadId
            const selected = isLead || memberIds.includes(a.id)
            return (
              <li key={a.id} className="flex items-center gap-1">
                <label
                  className={cn(
                    'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 hover:bg-secondary',
                    selected && 'border-border bg-secondary/60'
                  )}
                >
                  <input
                    type="checkbox"
                    className="accent-primary"
                    checked={selected}
                    disabled={!selected && full && leadId !== ''}
                    onChange={() => toggle(a.id)}
                  />
                  <AvatarEmoji avatar={pictureOf(a.id, a)} imageClassName="size-6 object-contain" />
                  <span className="truncate">{a.name}</span>
                </label>
                {selected && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-pressed={isLead}
                    aria-label={t('bobigo:squad.form.makeLead', { name: a.name })}
                    title={t('bobigo:squad.form.makeLead', { name: a.name })}
                    onClick={() => makeLead(a.id)}
                  >
                    <Star className={cn('size-4', isLead && 'fill-primary text-primary')} />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('bobigo:team.cancel')}
          </Button>
          <Button
            size="sm"
            disabled={!valid}
            onClick={() => {
              onSave({
                id: squad?.id ?? crypto.randomUUID(),
                presetId: squad?.presetId,
                name: name.trim(),
                emoji: emoji.trim() || '🏢',
                description: description.trim(),
                leadId,
                memberIds,
              })
              onClose()
            }}
          >
            {t('bobigo:team.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

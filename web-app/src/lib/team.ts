import presets from '@/data/team-presets.json'

/**
 * The company team: ready-made AI colleagues and the squads they form.
 *
 * A colleague is an ordinary assistant with a well-known id, so chats, history,
 * the editor and per-assistant models all work on it unchanged. What an
 * assistant cannot hold (character, opening questions) comes from the preset.
 */

export type TeamLang = 'vi' | 'en'

export const MASCOT_PEOPLE = [
  'glasses', 'hijabi', 'cap', 'builder', 'beard', 'bald', 'grandpa', 'granny',
  'nurse', 'chef', 'scientist', 'afro', 'astronaut', 'knight', 'sikh', 'skater',
] as const
export type MascotPerson = (typeof MASCOT_PEOPLE)[number]

export const DEPARTMENTS = [
  'exec', 'hr', 'it', 'finance', 'legal', 'marketing', 'sales', 'data', 'custom',
] as const
export type Department = (typeof DEPARTMENTS)[number]

type PresetText = {
  name: string
  title: string
  tagline: string
  bio: string
  persona: string
  instructions: string
  greeting: string
  starters: string[]
  strengths: string[]
}
export type ColleaguePreset = {
  id: string
  emoji: string
  mascot: MascotPerson
  dept: Department
  avatar: 'mascot' | 'emoji'
  vi: PresetText
  en: PresetText
}
type SquadText = { name: string; description: string; starters: string[] }
type SquadPreset = {
  id: string
  emoji: string
  lead: string
  members: string[]
  vi: SquadText
  en: SquadText
}

export type Squad = {
  id: string
  /** Set on squads that came from a preset; gives them their suggested briefs. */
  presetId?: string
  name: string
  emoji: string
  description: string
  /** Assistant ids. The lead plans and concludes, the members do the work. */
  leadId: string
  memberIds: string[]
}

export const COLLEAGUES = presets.people as ColleaguePreset[]
const SQUADS = presets.squads as SquadPreset[]

const ID_PREFIX = 'bobigo-'
export const colleagueId = (presetId: string) => ID_PREFIX + presetId

const presetById = new Map(COLLEAGUES.map((p) => [colleagueId(p.id), p]))
export const presetOf = (assistantId?: string): ColleaguePreset | undefined =>
  assistantId ? presetById.get(assistantId) : undefined

export const mascotImage = (person: MascotPerson) =>
  `/images/mascots/people/${person}.webp`

/** Presets exist in Vietnamese and English; other UI languages get English. */
export const teamLang = (uiLanguage: string): TeamLang =>
  uiLanguage === 'vn' ? 'vi' : 'en'

/** How a colleague talks: like a person in a chat, honest about being an AI. */
function styleGuide(preset: ColleaguePreset, lang: TeamLang): string[] {
  const others = COLLEAGUES.filter((p) => p.id !== preset.id)
    .map((p) => p[lang].name)
    .join(', ')
  return lang === 'en'
    ? [
        'Conversation style: talk like a real colleague in a chat — natural, warm and to the point.',
        'Keep replies short by default (a few sentences); use lists or headings only when the content really needs structure.',
        'If the request is unclear, ask one focused question before a long answer. Refer back to what the user said earlier.',
        'Skip boilerplate such as "As an AI…" or repeating the question. If asked directly, say honestly that you are the company\'s AI assistant.',
        `If something is outside your role, say so and point to the right colleague: ${others}.`,
        'Reply in English unless the user writes in another language.',
      ]
    : [
        'Phong cách: trò chuyện như một đồng nghiệp thật đang nhắn tin — tự nhiên, ấm áp, đi thẳng vào việc.',
        'Mặc định trả lời ngắn (vài câu); chỉ dùng gạch đầu dòng hay tiêu đề khi nội dung thật sự cần cấu trúc.',
        'Nếu yêu cầu chưa rõ, hỏi lại đúng một câu trọng tâm trước khi trả lời dài. Nhắc lại chi tiết người dùng đã nói khi hữu ích.',
        'Bỏ những câu rập khuôn như "Là một AI…" hay lặp lại câu hỏi. Nếu được hỏi thẳng, thành thật rằng bạn là trợ lý AI của công ty.',
        `Việc ngoài chuyên môn thì nói rõ và giới thiệu đúng đồng nghiệp phụ trách: ${others}.`,
        'Trả lời bằng tiếng Việt, trừ khi người dùng viết bằng ngôn ngữ khác.',
      ]
}

/** A preset as an assistant record, in the given language. */
export function colleagueFromPreset(
  preset: ColleaguePreset,
  lang: TeamLang
): Assistant {
  const text = preset[lang]
  return {
    id: colleagueId(preset.id),
    name: text.name,
    avatar: preset.avatar === 'mascot' ? mascotImage(preset.mascot) : preset.emoji,
    description: text.tagline,
    created_at: Date.now(),
    parameters: {},
    instructions: [
      lang === 'en'
        ? `You are the company's AI assistant in the role of ${text.title}.`
        : `Bạn là trợ lý AI của công ty, đảm nhận vai trò ${text.title}.`,
      text.persona,
      text.instructions,
      ...styleGuide(preset, lang),
    ].join('\n'),
  }
}

const TRANSLATED = ['name', 'description', 'instructions'] as const

/**
 * The colleague in `lang`, or null when nothing changes. Only fields that still
 * hold the other language's preset text are translated, so edits survive.
 */
export function localizeColleague(
  assistant: Assistant,
  lang: TeamLang
): Assistant | null {
  const preset = presetOf(assistant.id)
  if (!preset) return null
  const from = colleagueFromPreset(preset, lang === 'en' ? 'vi' : 'en')
  const to = colleagueFromPreset(preset, lang)
  const next = { ...assistant }
  let changed = false
  for (const field of TRANSLATED) {
    if (assistant[field] === from[field] && from[field] !== to[field]) {
      next[field] = to[field] as string
      changed = true
    }
  }
  return changed ? next : null
}

export function presetSquads(lang: TeamLang): Squad[] {
  return SQUADS.map((s) => ({
    id: s.id,
    presetId: s.id,
    name: s[lang].name,
    emoji: s.emoji,
    description: s[lang].description,
    leadId: colleagueId(s.lead),
    memberIds: s.members.map(colleagueId),
  }))
}

/** Same rule as `localizeColleague`; returns the squad itself when unchanged. */
export function localizeSquad(squad: Squad, lang: TeamLang): Squad {
  const preset = SQUADS.find((s) => s.id === squad.presetId)
  if (!preset) return squad
  const from = preset[lang === 'en' ? 'vi' : 'en']
  const to = preset[lang]
  const name = squad.name === from.name ? to.name : squad.name
  const description =
    squad.description === from.description ? to.description : squad.description
  return name === squad.name && description === squad.description
    ? squad
    : { ...squad, name, description }
}

export const squadBriefs = (squad: Squad, lang: TeamLang): string[] =>
  SQUADS.find((s) => s.id === squad.presetId)?.[lang].starters ?? []

/** The lead sits in the middle of the table, the team on both sides. */
export function seating(squad: Squad): string[] {
  const half = Math.ceil(squad.memberIds.length / 2)
  return [
    ...squad.memberIds.slice(0, half),
    squad.leadId,
    ...squad.memberIds.slice(half),
  ]
}

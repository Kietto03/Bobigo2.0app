import { cn } from '@/lib/utils'
import {
  useInterfaceSettings,
  ACCENT_COLORS,
} from '@/hooks/useInterfaceSettings'
import { useTheme } from '@/hooks/useTheme'

export function AccentColorPicker() {
  const { accentColor, setAccentColor } = useInterfaceSettings()
  const isDark = useTheme((s) => s.isDark)

  return (
    <div className="flex items-center gap-1.5 flex-wrap" role="radiogroup">
      {ACCENT_COLORS.map((color) => {
        const isSelected = color.value === accentColor
        return (
          <button
            key={color.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            title={color.name}
            onClick={() => setAccentColor(color.value)}
            className={cn(
              'flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-2.5 text-xs text-muted-foreground transition-colors cursor-pointer hover:text-foreground',
              isSelected && 'border-foreground/30 bg-secondary text-foreground'
            )}
          >
            <span
              className="size-3 rounded-full"
              style={{
                backgroundColor: isDark ? color.swatch.dark : color.swatch.light,
              }}
            />
            {color.name}
          </button>
        )
      })}
    </div>
  )
}

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { Button } from '@renderer/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { cn } from '@renderer/lib/utils'
import type { ThemePreference } from '@shared/ipc'

interface ThemeToggleProps {
  preference: ThemePreference
  onChange(preference: ThemePreference): void
}

const OPTIONS: { value: ThemePreference; label: string; Icon: LucideIcon }[] = [
  { value: 'system', label: 'Usar el tema del sistema', Icon: Monitor },
  { value: 'light', label: 'Tema claro', Icon: Sun },
  { value: 'dark', label: 'Tema oscuro', Icon: Moon }
]

/** Three-way switch: system / light / dark. */
export function ThemeToggle({ preference, onChange }: ThemeToggleProps): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label="Tema"
      className="flex items-center gap-0.5 rounded-lg border border-border p-0.5"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const isActive = preference === value
        return (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={label}
                aria-pressed={isActive}
                onClick={() => onChange(value)}
                className={cn(
                  'text-muted-foreground',
                  isActive && 'bg-secondary text-foreground hover:bg-secondary'
                )}
              >
                <Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}

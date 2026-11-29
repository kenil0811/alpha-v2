// A switch for something that is on or off (an automation, connection tables in the rail). Its label
// is the thing's one name, the same on and off (its state is the switch's own, read aloud with
// it); it shows as a tip too, unless the same name sits beside it (named), or a tip says more.
import { cn } from './cn.ts'

export function Switch({
  checked,
  onChange,
  label,
  named,
  tip,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  named?: boolean
  tip?: string | undefined // why it can't be changed, say; the name stays the label
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-tip={tip ?? (named ? undefined : label)}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'group/switch relative h-5 w-8 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50',
        checked ? 'bg-good' : 'bg-line',
      )}
    >
      <span
        className={cn(
          // the knob springs across, and stretches a little while it is held
          'absolute top-0.5 h-4 w-4 rounded-full bg-surface shadow-btn transition-[left,width] duration-200 ease-spring group-active/switch:w-5',
          checked ? 'left-3.5 group-active/switch:left-2.5' : 'left-0.5',
        )}
      />
    </button>
  )
}

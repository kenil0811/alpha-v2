// The window's buttons: a plain one, the primary in the accent, a soft one, a ghost, and an
// icon button. Weight and spacing live here, never in a screen.
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from './cn.ts'

const button = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border font-medium press disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        // every kind changes colour under the pointer, into the accent's tint; the primary darkens
        default:
          'border-line bg-surface text-ink hover:border-accent-line hover:bg-accent-soft hover:text-accent',
        primary: 'border-accent bg-accent text-accent-ink hover:brightness-90 active:brightness-80',
        // a way onward that is not the screen's main act: Open page
        soft: 'border-accent-line bg-accent-soft text-accent hover:border-accent',
        ghost:
          'border-transparent bg-transparent text-ink-2 hover:bg-accent-soft hover:text-accent',
        warn: 'border-line bg-surface text-warn hover:bg-hover',
        danger: 'border-line bg-surface text-bad hover:bg-bad-soft',
      },
      size: {
        default: 'h-7.5 px-3 text-md',
        sm: 'h-6.5 px-2.5 text-sm',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

// busy: what it does is on its way; it turns a small wheel and can't be pressed again until done.
export function Button({
  className,
  variant,
  size,
  type = 'button',
  busy,
  disabled,
  children,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof button> & { busy?: boolean | undefined }) {
  return (
    <button
      type={type}
      className={cn(button({ variant, size }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {busy && <Loader2 className="size-3.5 animate-spin" />}
      {children}
    </button>
  )
}

// A square button holding one icon; its label is for screen readers and the tooltip.
export function IconButton({
  label,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      data-tip={label}
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 press hover:bg-hover hover:text-ink disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

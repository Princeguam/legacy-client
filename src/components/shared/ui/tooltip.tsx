import { cloneElement, useEffect, useId, useRef, useState, type ComponentProps, type ReactElement } from 'react'

export function Tooltip({ content, children }: { content: string; children: ReactElement<ComponentProps<'button'>> }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const focused = useRef(false)
  const keyboard = useRef(true)
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => {
    const pointer = () => { keyboard.current = false; focused.current = false; clearTimer(); setOpen(false) }
    const key = (event: KeyboardEvent) => { keyboard.current = true; if (event.key === 'Escape') { clearTimer(); setOpen(false) } }
    const activate = () => { clearTimer(); setOpen(false) }
    document.addEventListener('pointerdown', pointer, true)
    document.addEventListener('keydown', key, true)
    document.addEventListener('click', activate, true)
    return () => { clearTimer(); document.removeEventListener('pointerdown', pointer, true); document.removeEventListener('keydown', key, true); document.removeEventListener('click', activate, true) }
  }, [])
  return <span className="tooltip-anchor" onPointerEnter={event => { if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover)').matches) return; clearTimer(); timer.current = setTimeout(() => setOpen(true), 500) }} onPointerLeave={() => { clearTimer(); if (!focused.current) timer.current = setTimeout(() => setOpen(false), 100) }} onFocus={event => { focused.current = keyboard.current && (event.target as HTMLElement).matches(':focus-visible'); clearTimer(); if (focused.current) setOpen(true) }} onBlur={() => { focused.current = false; clearTimer(); setOpen(false) }}>
    {cloneElement(children, { 'aria-describedby': [children.props['aria-describedby'], open ? id : undefined].filter(Boolean).join(' ') || undefined })}
    {open && <span id={id} role="tooltip" className="ui-tooltip">{content}</span>}
  </span>
}

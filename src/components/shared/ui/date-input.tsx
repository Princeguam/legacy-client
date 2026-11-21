import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { Input } from './input'
import './date-input.css'

type DateInputProps = Omit<ComponentProps<'input'>, 'type'> & { type?: 'date' | 'month' }

/** Constrain the native date control while preserving its platform display and picker. */
export function DateInput({ type = 'date', className, ...props }: DateInputProps) {
  return <Input {...props} type={type} className={cn('ui-date-input', className)} />
}

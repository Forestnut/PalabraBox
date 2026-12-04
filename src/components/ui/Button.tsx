import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: [
    'bg-pb-amber text-white shadow-[0_4px_0_0_#ad570f]',
    'hover:brightness-110 hover:-translate-y-px',
    'active:shadow-[0_0_0_0_#ad570f] active:translate-y-1',
  ].join(' '),
  secondary: [
    'bg-pb-emerald text-white shadow-[0_4px_0_0_#0f5440]',
    'hover:brightness-110 hover:-translate-y-px',
    'active:shadow-[0_0_0_0_#0f5440] active:translate-y-1',
  ].join(' '),
  ghost: [
    'bg-white text-pb-dark border-2 border-pb-line shadow-[0_3px_0_0_#e6dfd2]',
    'hover:border-pb-amber/40',
    'active:shadow-[0_0_0_0_#e6dfd2] active:translate-y-[3px]',
  ].join(' '),
  danger: [
    'bg-pb-error text-white shadow-[0_4px_0_0_#b91c1c]',
    'hover:brightness-110',
    'active:shadow-[0_0_0_0_#b91c1c] active:translate-y-1',
  ].join(' '),
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'py-2.5 px-4 text-sm rounded-xl',
  md: 'py-3 px-6 text-base rounded-2xl',
  lg: 'py-4 px-8 text-lg rounded-2xl',
}

export function Button({
  variant = 'primary',
  size = 'md',
  children,
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'relative inline-flex items-center justify-center font-bold tracking-wide transition-all select-none cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pb-amber',
        variantStyles[variant],
        sizeStyles[size],
        disabled && 'opacity-50 pointer-events-none grayscale',
        className,
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
}

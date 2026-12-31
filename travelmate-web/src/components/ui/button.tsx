import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] text-sm font-semibold tracking-[-0.01em] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A26] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:
          'bg-[#FF5A26] text-white hover:bg-[#E84A18] shadow-[0_4px_14px_rgba(255,90,38,0.26)] hover:shadow-[0_6px_18px_rgba(255,90,38,0.34)]',
        accent:
          'bg-[#191F28] text-white hover:bg-[#2C3542] shadow-[0_2px_10px_rgba(25,31,40,0.14)]',
        secondary:
          'bg-[#F2F4F6] text-[#191F28] hover:bg-[#E5E8EB] dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700',
        outline:
          'border border-[#E5E8EB] bg-white text-[#191F28] hover:bg-[#F9FAFB] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
        ghost:
          'text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28] dark:text-zinc-300 dark:hover:bg-zinc-800',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs',
        md: 'h-11 px-5 text-sm',
        lg: 'h-12 px-6 text-[15px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button: React.FC<ButtonProps> = ({ className, variant, size, ...props }) => (
  <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
);

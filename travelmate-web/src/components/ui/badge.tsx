import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-[-0.01em] transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#FFF1EC] text-[#D94111]',
        secondary: 'bg-[#F2F4F6] text-[#4E5968] dark:bg-zinc-800 dark:text-zinc-300',
        outline:
          'border border-[#E5E8EB] bg-white text-[#4E5968] dark:border-zinc-700 dark:text-zinc-300',
        success: 'bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-300',
        warning: 'bg-[#FFFBEB] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-300',
        legendary: 'bg-[#F59E0B] text-white',
        epic: 'bg-[#7C3AED] text-white',
        rare: 'bg-[#3182F6] text-white',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({ className, variant, ...props }) => (
  <span className={cn(badgeVariants({ variant }), className)} {...props} />
);

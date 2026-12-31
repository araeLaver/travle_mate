import React from 'react';
import { cn } from '../../lib/utils';

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={cn(
      'rounded-[22px] border border-[#191F28]/[0.05] bg-white text-[#191F28] shadow-[0_2px_12px_rgba(25,31,40,0.04)] transition-all duration-200 ease-out dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100',
      className
    )}
    {...props}
  />
);

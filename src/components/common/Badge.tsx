import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'emerald' | 'amber' | 'blue' | 'purple' | 'rose' | 'slate' | 'cyan';
  size?: 'sm' | 'md';
  dot?: boolean;
  className?: string;
}

/**
 * Minimal semantic status indicator without boxed pill clutter.
 */
export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'sm',
  dot = false,
  className = '',
}) => {
  const textStyles = {
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
    blue: 'text-sky-400',
    purple: 'text-indigo-300',
    rose: 'text-rose-400',
    cyan: 'text-teal-300',
    slate: 'text-slate-400',
  };

  const dotStyles = {
    emerald: 'bg-emerald-400',
    amber: 'bg-amber-400',
    blue: 'bg-sky-400',
    purple: 'bg-indigo-400',
    rose: 'bg-rose-400',
    cyan: 'bg-teal-400',
    slate: 'bg-slate-500',
  };

  const sizeStyles = {
    sm: 'text-xs',
    md: 'text-sm',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${textStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotStyles[variant]}`} />}
      {children}
    </span>
  );
};

import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';

interface GlassCardProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}

export function GlassCard({
  children,
  className = '',
  interactive = false,
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      className={`glass-card rounded-3xl ${
        interactive ? 'transition-colors duration-200 hover:bg-[#1A1A26]/85 hover:border-[#EDE8DF]/14' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

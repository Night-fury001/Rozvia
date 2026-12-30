import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

const VARIANTS = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 hover:shadow-lift disabled:bg-ink-300 disabled:shadow-none',
  secondary:
    'bg-[#fffaf0] text-ink-600 border border-ink-500 hover:border-ink-900 hover:text-ink-900 hover:bg-ink-100 disabled:opacity-50',
  ghost: 'bg-transparent text-ink-600 hover:bg-ink-100 hover:text-ink-900 disabled:opacity-50',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300',
  emerald: 'bg-glow-emerald text-white hover:bg-emerald-600 disabled:bg-emerald-200',
};

const SIZES = {
  sm: 'text-sm px-4 py-1.5 rounded-full gap-1.5',
  md: 'text-sm px-5 py-2 rounded-full gap-2',
  lg: 'text-base px-6 py-2.5 rounded-full gap-2',
};

const Button = forwardRef(
  (
    { children, variant = 'primary', size = 'md', isLoading = false, disabled, className, icon: Icon, ...props },
    ref
  ) => {
    return (
      <motion.button
        ref={ref}
        whileTap={{ scale: 0.97 }}
        disabled={disabled || isLoading}
        className={clsx(
          'inline-flex items-center justify-center font-semibold transition-colors duration-150 focus-ring disabled:cursor-not-allowed',
          VARIANTS[variant],
          SIZES[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          Icon && <Icon className="w-4 h-4" />
        )}
        {children}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
export default Button;

import { forwardRef } from 'react';
import clsx from 'clsx';

const TextArea = forwardRef(({ label, error, hint, rows = 4, className, containerClassName, ...props }, ref) => {
  return (
    <div className={clsx('w-full', containerClassName)}>
      {label && (
        <label htmlFor={props.id || props.name} className="block text-sm font-semibold text-ink-900 mb-1">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        rows={rows}
        className={clsx(
          'w-full rounded-md border bg-[#fffaf0] px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 transition-colors focus-ring resize-none',
          error ? 'border-rose-300 focus-visible:ring-rose-300' : 'border-ink-500 hover:border-ink-900 focus:border-ink-900',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-rose-600">{error}</p>}
      {!error && hint && <p className="mt-1.5 text-xs text-ink-400">{hint}</p>}
    </div>
  );
});

TextArea.displayName = 'TextArea';
export default TextArea;

import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 min-h-[40px]',
  {
    variants: {
      variant: {
        default: 'bg-navy-900 text-white hover:bg-navy-800 shadow-sm',
        secondary: 'bg-teal-600 text-white hover:bg-teal-700 shadow-sm',
        outline: 'border border-slate-200 bg-white text-navy-900 hover:bg-slate-50',
        ghost: 'text-navy-800 hover:bg-slate-100',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-red-700',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 min-h-[36px] rounded-md px-3 text-xs',
        lg: 'h-11 min-h-[44px] rounded-md px-6',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export const Button = React.forwardRef(
  ({ className, variant, size, type = 'button', asChild = false, children, ...props }, ref) => {
    const buttonClasses = cn(buttonVariants({ variant, size, className }));

    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children, {
        ...props,
        ref,
        className: cn(buttonClasses, children.props.className),
      });
    }

    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';


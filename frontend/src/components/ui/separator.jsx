import * as React from 'react';
import { cn } from '../../lib/utils.js';

const Separator = React.forwardRef(({ className, orientation = 'horizontal', ...props }, ref) => (
  <div
    ref={ref}
    role="separator"
    aria-orientation={orientation}
    className={cn(orientation === 'vertical' ? 'h-full w-px' : 'h-px w-full', 'shrink-0 bg-border', className)}
    {...props}
  />
));
Separator.displayName = 'Separator';

export { Separator };

'use client';

/**
 * RememberMeCheckbox Component
 *
 * A checkbox for users to control session persistence.
 * Checked by default for convenience.
 */

import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface RememberMeCheckboxProps {
  /** Whether the checkbox is checked */
  checked: boolean;
  /** Callback when checkbox state changes */
  onCheckedChange: (checked: boolean) => void;
  /** Optional ID for accessibility */
  id?: string;
  /** Additional CSS classes */
  className?: string;
  /** Whether the checkbox is disabled */
  disabled?: boolean;
}

export function RememberMeCheckbox({
  checked,
  onCheckedChange,
  id = 'remember-me',
  className = '',
  disabled = false,
}: RememberMeCheckboxProps) {
  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        disabled={disabled}
      />
      <Label
        htmlFor={id}
        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
      >
        Remember me
      </Label>
    </div>
  );
}

/**
 * Extended version with helper text
 */
export function RememberMeCheckboxWithHelp({
  checked,
  onCheckedChange,
  id = 'remember-me',
  className = '',
  disabled = false,
}: RememberMeCheckboxProps) {
  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center space-x-2">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
          disabled={disabled}
        />
        <Label
          htmlFor={id}
          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
        >
          Remember me
        </Label>
      </div>
      <p className="text-xs text-muted-foreground ml-6">
        {checked
          ? 'Stay signed in for 30 days'
          : 'Sign out when browser closes'}
      </p>
    </div>
  );
}

export default RememberMeCheckbox;

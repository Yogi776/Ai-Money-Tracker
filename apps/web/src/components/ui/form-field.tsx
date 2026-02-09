import { Label } from './label';

/**
 * Form field wrapper component for consistent form layouts.
 * Handles label, required indicator, error messages, and hints.
 */

interface FormFieldProps {
  /** Label text */
  label: string;
  /** HTML for attribute (should match input id) */
  htmlFor: string;
  /** Whether the field is required */
  required?: boolean;
  /** Error message to display */
  error?: string | null;
  /** Helper hint text */
  hint?: string;
  /** Additional class name for the wrapper */
  className?: string;
  /** Input or other form control */
  children: React.ReactNode;
}

/**
 * Form field wrapper with label, error, and hint support.
 * 
 * @example
 * ```tsx
 * <FormField label="Email" htmlFor="email" required error={errors.email}>
 *   <Input
 *     id="email"
 *     type="email"
 *     value={email}
 *     onChange={(e) => setEmail(e.target.value)}
 *     aria-invalid={!!errors.email}
 *     aria-describedby={errors.email ? 'email-error' : undefined}
 *   />
 * </FormField>
 * ```
 */
export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  className = '',
  children,
}: FormFieldProps) {
  const errorId = `${htmlFor}-error`;
  const hintId = `${htmlFor}-hint`;
  
  return (
    <div className={`space-y-2 ${className}`}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="text-red-500 ml-1" aria-hidden="true">*</span>
        )}
      </Label>
      
      {children}
      
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-red-500">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface FormRowProps {
  /** Number of columns (2, 3, or 4) */
  cols?: 2 | 3 | 4;
  /** Gap size */
  gap?: 'sm' | 'md' | 'lg';
  /** Additional class name */
  className?: string;
  /** Child form fields */
  children: React.ReactNode;
}

/**
 * Form row for horizontal layouts.
 * 
 * @example
 * ```tsx
 * <FormRow cols={2}>
 *   <FormField label="First Name" htmlFor="firstName">
 *     <Input id="firstName" />
 *   </FormField>
 *   <FormField label="Last Name" htmlFor="lastName">
 *     <Input id="lastName" />
 *   </FormField>
 * </FormRow>
 * ```
 */
export function FormRow({ cols = 2, gap = 'md', className = '', children }: FormRowProps) {
  const colStyles = {
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
  };
  
  const gapStyles = {
    sm: 'gap-2',
    md: 'gap-4',
    lg: 'gap-6',
  };

  return (
    <div className={`grid ${colStyles[cols]} ${gapStyles[gap]} ${className}`}>
      {children}
    </div>
  );
}

interface FormSectionProps {
  /** Section title */
  title?: string;
  /** Section description */
  description?: string;
  /** Additional class name */
  className?: string;
  /** Child form fields */
  children: React.ReactNode;
}

/**
 * Form section for grouping related fields.
 * 
 * @example
 * ```tsx
 * <FormSection title="Personal Information" description="Enter your details">
 *   <FormField label="Name" htmlFor="name">...</FormField>
 *   <FormField label="Email" htmlFor="email">...</FormField>
 * </FormSection>
 * ```
 */
export function FormSection({ title, description, className = '', children }: FormSectionProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      {(title || description) && (
        <div className="space-y-1">
          {title && <h3 className="text-lg font-medium">{title}</h3>}
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      )}
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}

export default FormField;

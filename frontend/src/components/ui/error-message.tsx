import { AlertCircle, XCircle } from 'lucide-react';

/**
 * Error message component with consistent styling and accessibility.
 * Can be used for form errors, API errors, and general error messages.
 */

interface ErrorMessageProps {
  /** Error message to display */
  message?: string | null;
  /** Optional class name for additional styling */
  className?: string;
  /** Error variant - 'soft' for form errors, 'alert' for critical errors */
  variant?: 'soft' | 'alert';
  /** Show icon before message */
  showIcon?: boolean;
  /** Callback when dismiss button is clicked (only for 'alert' variant) */
  onDismiss?: () => void;
}

/**
 * Reusable error message component.
 * 
 * @example
 * ```tsx
 * // Form error
 * <ErrorMessage message={errors.email} />
 * 
 * // API error with dismiss
 * <ErrorMessage 
 *   message={error.message} 
 *   variant="alert" 
 *   showIcon 
 *   onDismiss={() => setError(null)} 
 * />
 * ```
 */
export function ErrorMessage({ 
  message, 
  className = '', 
  variant = 'soft',
  showIcon = false,
  onDismiss,
}: ErrorMessageProps) {
  if (!message) return null;

  const baseStyles = 'text-sm rounded-md';
  
  const variantStyles = {
    soft: 'p-3 text-red-500 bg-red-50 dark:bg-red-900/20',
    alert: 'p-4 text-red-700 bg-red-100 dark:bg-red-900/30 dark:text-red-300 border border-red-200 dark:border-red-800',
  };

  return (
    <div 
      role="alert" 
      aria-live="polite"
      className={`${baseStyles} ${variantStyles[variant]} ${className}`}
    >
      <div className="flex items-start gap-2">
        {showIcon && (
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
        )}
        <span className="flex-1">{message}</span>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="flex-shrink-0 hover:opacity-70 transition-opacity"
            aria-label="Dismiss error"
          >
            <XCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Inline error text for form fields.
 * Smaller and simpler than ErrorMessage.
 * 
 * @example
 * ```tsx
 * <Input id="email" aria-describedby="email-error" />
 * <FieldError id="email-error" message={errors.email} />
 * ```
 */
interface FieldErrorProps {
  /** Unique ID for aria-describedby reference */
  id?: string;
  /** Error message to display */
  message?: string | null;
  /** Additional class name */
  className?: string;
}

export function FieldError({ id, message, className = '' }: FieldErrorProps) {
  if (!message) return null;

  return (
    <p 
      id={id} 
      role="alert" 
      className={`text-sm text-red-500 ${className}`}
    >
      {message}
    </p>
  );
}

export default ErrorMessage;

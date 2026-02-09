/**
 * Badge components for displaying transaction types and statuses.
 * Provides consistent styling across the application.
 */

interface TypeBadgeProps {
  /** Transaction type */
  type: 'income' | 'expense';
  /** Additional class name */
  className?: string;
  /** Size variant */
  size?: 'sm' | 'md';
}

/**
 * Badge for displaying income/expense type.
 * 
 * @example
 * ```tsx
 * <TypeBadge type={transaction.type} />
 * <TypeBadge type="income" size="sm" />
 * ```
 */
export function TypeBadge({ type, className = '', size = 'sm' }: TypeBadgeProps) {
  const baseStyles = 'rounded-full font-medium inline-flex items-center justify-center';
  
  const sizeStyles = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-sm',
  };
  
  const typeStyles = {
    income: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    expense: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  };

  return (
    <span className={`${baseStyles} ${sizeStyles[size]} ${typeStyles[type]} ${className}`}>
      {type}
    </span>
  );
}

interface StatusBadgeProps {
  /** Status value */
  status: 'active' | 'paused' | 'completed' | 'cancelled' | 'pending';
  /** Additional class name */
  className?: string;
  /** Size variant */
  size?: 'sm' | 'md';
}

/**
 * Badge for displaying status values.
 * 
 * @example
 * ```tsx
 * <StatusBadge status={rule.isActive ? 'active' : 'paused'} />
 * <StatusBadge status="completed" />
 * ```
 */
export function StatusBadge({ status, className = '', size = 'sm' }: StatusBadgeProps) {
  const baseStyles = 'rounded-full font-medium inline-flex items-center justify-center';
  
  const sizeStyles = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-sm',
  };
  
  const statusStyles: Record<string, string> = {
    active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    paused: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    cancelled: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300',
    pending: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  };

  return (
    <span className={`${baseStyles} ${sizeStyles[size]} ${statusStyles[status]} ${className}`}>
      {status}
    </span>
  );
}

interface FrequencyBadgeProps {
  /** Frequency value */
  frequency: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  /** Interval (e.g., every 2 weeks) */
  interval?: number;
  /** Additional class name */
  className?: string;
}

/**
 * Badge for displaying frequency with optional interval.
 * 
 * @example
 * ```tsx
 * <FrequencyBadge frequency="monthly" />
 * <FrequencyBadge frequency="weekly" interval={2} /> // "Every 2 weeks"
 * ```
 */
export function FrequencyBadge({ frequency, interval = 1, className = '' }: FrequencyBadgeProps) {
  const frequencyLabels: Record<string, string> = {
    daily: interval === 1 ? 'Daily' : `Every ${interval} days`,
    weekly: interval === 1 ? 'Weekly' : `Every ${interval} weeks`,
    monthly: interval === 1 ? 'Monthly' : `Every ${interval} months`,
    quarterly: interval === 1 ? 'Quarterly' : `Every ${interval} quarters`,
    yearly: interval === 1 ? 'Yearly' : `Every ${interval} years`,
  };

  return (
    <span className={`px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 ${className}`}>
      {frequencyLabels[frequency]}
    </span>
  );
}

export default TypeBadge;

import { useState, useCallback, useMemo } from 'react';

/**
 * Form validation hook for managing form state, validation, and errors.
 * Reduces boilerplate for form handling across the application.
 */

/** Validator function type - returns error message or null if valid */
type Validator<T, K extends keyof T> = (value: T[K], values: T) => string | null;

/** Validators configuration object */
type Validators<T> = {
  [K in keyof T]?: Validator<T, K>;
};

/** Form errors object */
type FormErrors<T> = Partial<Record<keyof T, string>>;

/** Return type of useFormValidation hook */
interface UseFormValidationReturn<T> {
  /** Current form values */
  values: T;
  /** Current validation errors */
  errors: FormErrors<T>;
  /** Update a single field value */
  setValue: <K extends keyof T>(field: K, value: T[K]) => void;
  /** Update multiple field values at once */
  setValues: (updates: Partial<T>) => void;
  /** Set a specific error manually */
  setError: (field: keyof T, message: string) => void;
  /** Clear a specific error */
  clearError: (field: keyof T) => void;
  /** Clear all errors */
  clearErrors: () => void;
  /** Validate all fields and return whether form is valid */
  validate: () => boolean;
  /** Validate a single field */
  validateField: (field: keyof T) => boolean;
  /** Reset form to initial values */
  reset: () => void;
  /** Check if form has been modified */
  isDirty: boolean;
  /** Check if form has any errors */
  hasErrors: boolean;
}

/**
 * Form validation and state management hook.
 * 
 * @param initialValues - Initial form values
 * @param validators - Validation functions for each field
 * @returns Form state and helper functions
 * 
 * @example
 * ```tsx
 * const { values, errors, setValue, validate } = useFormValidation(
 *   { email: '', password: '' },
 *   {
 *     email: (value) => !value ? 'Required' : !value.includes('@') ? 'Invalid email' : null,
 *     password: (value) => !value ? 'Required' : value.length < 8 ? 'Too short' : null,
 *   }
 * );
 * 
 * const handleSubmit = (e: FormEvent) => {
 *   e.preventDefault();
 *   if (validate()) {
 *     // Submit form
 *   }
 * };
 * ```
 */
export function useFormValidation<T extends Record<string, unknown>>(
  initialValues: T,
  validators: Validators<T> = {}
): UseFormValidationReturn<T> {
  const [values, setValuesState] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FormErrors<T>>({});
  const [touched, setTouched] = useState<Set<keyof T>>(new Set());

  // Update a single field
  const setValue = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValuesState(prev => ({ ...prev, [field]: value }));
    setTouched(prev => new Set(prev).add(field));
    // Clear error when field is updated
    setErrors(prev => {
      if (prev[field]) {
        const { [field]: _, ...rest } = prev;
        return rest as FormErrors<T>;
      }
      return prev;
    });
  }, []);

  // Update multiple fields at once
  const setValues = useCallback((updates: Partial<T>) => {
    setValuesState(prev => ({ ...prev, ...updates }));
    setTouched(prev => {
      const newTouched = new Set(prev);
      Object.keys(updates).forEach(key => newTouched.add(key as keyof T));
      return newTouched;
    });
  }, []);

  // Set a specific error
  const setError = useCallback((field: keyof T, message: string) => {
    setErrors(prev => ({ ...prev, [field]: message }));
  }, []);

  // Clear a specific error
  const clearError = useCallback((field: keyof T) => {
    setErrors(prev => {
      if (prev[field]) {
        const { [field]: _, ...rest } = prev;
        return rest as FormErrors<T>;
      }
      return prev;
    });
  }, []);

  // Clear all errors
  const clearErrors = useCallback(() => {
    setErrors({});
  }, []);

  // Validate a single field
  const validateField = useCallback((field: keyof T): boolean => {
    const validator = validators[field];
    if (!validator) return true;

    const error = validator(values[field], values);
    if (error) {
      setErrors(prev => ({ ...prev, [field]: error }));
      return false;
    } else {
      setErrors(prev => {
        if (prev[field]) {
          const { [field]: _, ...rest } = prev;
          return rest as FormErrors<T>;
        }
        return prev;
      });
      return true;
    }
  }, [values, validators]);

  // Validate all fields
  const validate = useCallback((): boolean => {
    const newErrors: FormErrors<T> = {};
    let isValid = true;

    for (const field of Object.keys(validators) as (keyof T)[]) {
      const validator = validators[field];
      if (validator) {
        const error = validator(values[field], values);
        if (error) {
          newErrors[field] = error;
          isValid = false;
        }
      }
    }

    setErrors(newErrors);
    return isValid;
  }, [values, validators]);

  // Reset form to initial values
  const reset = useCallback(() => {
    setValuesState(initialValues);
    setErrors({});
    setTouched(new Set());
  }, [initialValues]);

  // Check if form has been modified
  const isDirty = useMemo(() => {
    return touched.size > 0 && 
      Object.keys(initialValues).some(
        key => values[key as keyof T] !== initialValues[key as keyof T]
      );
  }, [values, initialValues, touched]);

  // Check if form has any errors
  const hasErrors = useMemo(() => {
    return Object.keys(errors).length > 0;
  }, [errors]);

  return {
    values,
    errors,
    setValue,
    setValues,
    setError,
    clearError,
    clearErrors,
    validate,
    validateField,
    reset,
    isDirty,
    hasErrors,
  };
}

/**
 * Common validators for reuse across forms.
 */
export const validators = {
  /** Validates that a field is not empty */
  required: (message = 'This field is required') => 
    (value: unknown): string | null => {
      if (value === undefined || value === null || value === '') {
        return message;
      }
      if (typeof value === 'string' && !value.trim()) {
        return message;
      }
      return null;
    },

  /** Validates email format */
  email: (message = 'Please enter a valid email address') => 
    (value: string): string | null => {
      if (!value) return null; // Use with required() for mandatory fields
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailRegex.test(value) ? null : message;
    },

  /** Validates minimum length */
  minLength: (min: number, message?: string) => 
    (value: string): string | null => {
      if (!value) return null;
      return value.length >= min ? null : (message || `Must be at least ${min} characters`);
    },

  /** Validates maximum length */
  maxLength: (max: number, message?: string) => 
    (value: string): string | null => {
      if (!value) return null;
      return value.length <= max ? null : (message || `Must be at most ${max} characters`);
    },

  /** Validates positive number */
  positiveNumber: (message = 'Must be a positive number') => 
    (value: number | string): string | null => {
      const num = typeof value === 'string' ? parseFloat(value) : value;
      if (isNaN(num)) return message;
      return num > 0 ? null : message;
    },

  /** Combines multiple validators */
  combine: <T>(...fns: ((value: T) => string | null)[]) => 
    (value: T): string | null => {
      for (const fn of fns) {
        const error = fn(value);
        if (error) return error;
      }
      return null;
    },
};

export default useFormValidation;

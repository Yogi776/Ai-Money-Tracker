'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, RecurringRule, CreateRecurringData, RecurringFrequency, Category } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { 
  Wallet, 
  CreditCard, 
  Shield, 
  Home, 
  Tv,
  Sparkles,
  Plus,
  Tag
} from 'lucide-react';

// Preset templates for common recurring transactions
const PRESET_TEMPLATES = [
  {
    id: 'salary',
    name: 'Salary',
    icon: Wallet,
    color: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
    defaults: {
      type: 'income' as const,
      frequency: 'monthly' as RecurringFrequency,
      dayOfMonth: 1,
      nameSuffix: 'Monthly Salary',
    },
  },
  {
    id: 'emi',
    name: 'EMI',
    icon: CreditCard,
    color: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
    defaults: {
      type: 'expense' as const,
      frequency: 'monthly' as RecurringFrequency,
      dayOfMonth: 5,
      nameSuffix: 'Loan EMI',
    },
  },
  {
    id: 'lic',
    name: 'LIC Premium',
    icon: Shield,
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    defaults: {
      type: 'expense' as const,
      frequency: 'quarterly' as RecurringFrequency,
      dayOfMonth: 15,
      nameSuffix: 'LIC Premium',
    },
  },
  {
    id: 'rent',
    name: 'Rent',
    icon: Home,
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
    defaults: {
      type: 'expense' as const,
      frequency: 'monthly' as RecurringFrequency,
      dayOfMonth: 1,
      nameSuffix: 'House Rent',
    },
  },
  {
    id: 'subscription',
    name: 'Subscription',
    icon: Tv,
    color: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
    defaults: {
      type: 'expense' as const,
      frequency: 'monthly' as RecurringFrequency,
      dayOfMonth: 10,
      nameSuffix: 'Subscription',
    },
  },
];

const FREQUENCY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

const DAY_OF_WEEK_OPTIONS = [
  { value: '0', label: 'Sunday' },
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
];

interface FormErrors {
  name?: string;
  amount?: string;
  categoryId?: string;
  startDate?: string;
  dayOfMonth?: string;
  dayOfWeek?: string;
  api?: string;
}

interface RecurringFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule?: RecurringRule | null;
  onSubmit: (data: CreateRecurringData) => Promise<void>;
  isLoading?: boolean;
}

export function RecurringForm({
  open,
  onOpenChange,
  editingRule,
  onSubmit,
  isLoading,
}: RecurringFormProps) {
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formData, setFormData] = useState<Partial<CreateRecurringData>>({
    type: 'expense',
    frequency: 'monthly',
    interval: 1,
    dayOfMonth: 1,
    startDate: new Date().toISOString().split('T')[0],
  });

  // Fetch categories
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.getCategories(),
  });

  // Create category mutation
  const createCategoryMutation = useMutation({
    mutationFn: (data: { name: string; type: 'expense' | 'income' }) => api.createCategory(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      // Auto-select the newly created category
      if (response.category?.id) {
        updateField('categoryId', response.category.id);
        clearError('categoryId');
      }
      setShowAddCategory(false);
      setNewCategoryName('');
    },
  });

  const categories = categoriesData?.categories || [];
  const filteredCategories = categories.filter((c) => c.type === formData.type);

  // Validation function
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Name validation
    if (!formData.name?.trim()) {
      newErrors.name = 'Name is required';
    }

    // Amount validation
    if (!formData.amount) {
      newErrors.amount = 'Amount is required';
    } else if (formData.amount <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    }

    // Category validation
    if (!formData.categoryId) {
      newErrors.categoryId = 'Please select a category';
    }

    // Start date validation
    if (!formData.startDate) {
      newErrors.startDate = 'Start date is required';
    }

    // Day of month validation for monthly/quarterly/yearly
    const showDayOfMonth = ['monthly', 'quarterly', 'yearly'].includes(formData.frequency || '');
    if (showDayOfMonth && !formData.dayOfMonth) {
      newErrors.dayOfMonth = 'Day of month is required';
    } else if (showDayOfMonth && (formData.dayOfMonth! < 1 || formData.dayOfMonth! > 31)) {
      newErrors.dayOfMonth = 'Day must be between 1 and 31';
    }

    // Day of week validation for weekly
    const showDayOfWeek = formData.frequency === 'weekly';
    if (showDayOfWeek && formData.dayOfWeek === undefined) {
      newErrors.dayOfWeek = 'Day of week is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Clear specific error when field changes
  const clearError = (field: keyof FormErrors) => {
    if (errors[field]) {
      setErrors({ ...errors, [field]: undefined });
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim() || !formData.type) return;
    
    const trimmedName = newCategoryName.trim().toLowerCase();
    
    // Check if category already exists (case-insensitive)
    const existingCategory = filteredCategories.find(
      (c) => c.name.toLowerCase() === trimmedName
    );
    
    if (existingCategory) {
      // Category already exists - just select it
      updateField('categoryId', existingCategory.id);
      clearError('categoryId');
      setShowAddCategory(false);
      setNewCategoryName('');
      return;
    }
    
    // Category doesn't exist - create it
    try {
      await createCategoryMutation.mutateAsync({
        name: newCategoryName.trim(),
        type: formData.type,
      });
    } catch (error: unknown) {
      // If conflict error (category created by another process), refresh and try to find it
      const err = error as { code?: string };
      if (err?.code === 'CONFLICT') {
        await queryClient.invalidateQueries({ queryKey: ['categories'] });
        // Try to find and select the existing category after refresh
        const refreshedCategories = await api.getCategories();
        const found = refreshedCategories.categories.find(
          (c) => c.name.toLowerCase() === trimmedName && c.type === formData.type
        );
        if (found) {
          updateField('categoryId', found.id);
          clearError('categoryId');
          setShowAddCategory(false);
          setNewCategoryName('');
        }
      } else {
        // Log error for debugging but don't crash the UI
        console.error('Failed to create category:', error);
        // Could add a toast notification here in production
      }
    }
  };

  // Reset form when dialog opens/closes or editing rule changes
  useEffect(() => {
    if (open) {
      if (editingRule) {
        setFormData({
          name: editingRule.name,
          type: editingRule.type,
          amount: editingRule.amount,
          categoryId: editingRule.categoryId,
          frequency: editingRule.frequency,
          interval: editingRule.interval,
          dayOfMonth: editingRule.dayOfMonth || undefined,
          dayOfWeek: editingRule.dayOfWeek || undefined,
          startDate: editingRule.startDate.split('T')[0],
          endDate: editingRule.endDate?.split('T')[0] || undefined,
          merchant: editingRule.merchant || undefined,
          notes: editingRule.notes || undefined,
        });
        setSelectedTemplate(null);
        setErrors({});
      } else {
        setFormData({
          type: 'expense',
          frequency: 'monthly',
          interval: 1,
          dayOfMonth: 1,
          startDate: new Date().toISOString().split('T')[0],
        });
        setSelectedTemplate(null);
        setErrors({});
      }
    }
  }, [open, editingRule]);

  // Apply template when selected
  const applyTemplate = (templateId: string) => {
    const template = PRESET_TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      setSelectedTemplate(templateId);
      setFormData((prev) => ({
        ...prev,
        type: template.defaults.type,
        frequency: template.defaults.frequency,
        dayOfMonth: template.defaults.dayOfMonth,
        name: template.defaults.nameSuffix,
      }));
      // Clear name error since template provides a name
      clearError('name');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clear API error before validation
    setErrors({ ...errors, api: undefined });
    
    // Validate form
    if (!validateForm()) {
      return;
    }

    // Convert date strings to ISO datetime format for backend
    const submitData: CreateRecurringData = {
      ...formData as CreateRecurringData,
      startDate: formData.startDate 
        ? new Date(formData.startDate + 'T00:00:00.000Z').toISOString()
        : new Date().toISOString(),
      endDate: formData.endDate 
        ? new Date(formData.endDate + 'T23:59:59.999Z').toISOString()
        : undefined,
    };

    try {
      await onSubmit(submitData);
      onOpenChange(false);
    } catch (error: unknown) {
      const err = error as { message?: string };
      setErrors({ ...errors, api: err.message || 'Failed to save recurring rule' });
    }
  };

  const updateField = <K extends keyof CreateRecurringData>(
    field: K,
    value: CreateRecurringData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const showDayOfMonth = ['monthly', 'quarterly', 'yearly'].includes(formData.frequency || '');
  const showDayOfWeek = formData.frequency === 'weekly';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            {editingRule ? 'Edit Recurring Rule' : 'Create Recurring Rule'}
          </DialogTitle>
          <DialogDescription>
            {editingRule
              ? 'Update the recurring transaction details below.'
              : 'Set up a recurring transaction for regular income or expenses.'}
          </DialogDescription>
        </DialogHeader>

        {/* API Error Display */}
        {errors.api && (
          <div className="p-3 text-sm text-red-500 bg-red-50 dark:bg-red-900/20 rounded-md">
            {errors.api}
          </div>
        )}

        {/* Template Selection (only for new rules) */}
        {!editingRule && (
          <div className="mb-6">
            <Label className="mb-3 block">Quick Templates</Label>
            <div className="grid grid-cols-5 gap-2">
              {PRESET_TEMPLATES.map((template) => {
                const Icon = template.icon;
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => applyTemplate(template.id)}
                    className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                      selectedTemplate === template.id
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
                        : 'border-transparent bg-slate-100 dark:bg-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className={`p-2 rounded-full ${template.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-medium">{template.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
            <Input
              id="name"
              value={formData.name || ''}
              onChange={(e) => {
                updateField('name', e.target.value);
                clearError('name');
              }}
              placeholder="e.g., Monthly Salary, Home Loan EMI"
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name}</p>
            )}
          </div>

          {/* Type and Amount */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Type <span className="text-red-500">*</span></Label>
              <Select
                value={formData.type || 'expense'}
                onValueChange={(value) => {
                  updateField('type', value as 'expense' | 'income');
                  updateField('categoryId', ''); // Reset category when type changes
                  setShowAddCategory(false); // Hide add category form when type changes
                  setNewCategoryName('');
                  clearError('categoryId');
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (INR) <span className="text-red-500">*</span></Label>
              <Input
                id="amount"
                type="number"
                min="0"
                step="0.01"
                value={formData.amount || ''}
                onChange={(e) => {
                  const value = parseFloat(e.target.value);
                  updateField('amount', isNaN(value) ? 0 : value);
                  clearError('amount');
                }}
                placeholder="Enter amount"
                className={errors.amount ? 'border-red-500' : ''}
              />
              {errors.amount && (
                <p className="text-sm text-red-500">{errors.amount}</p>
              )}
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
              <button
                type="button"
                onClick={() => setShowAddCategory(!showAddCategory)}
                className="text-xs text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                Add Custom
              </button>
            </div>
            
            {/* Add Custom Category Form */}
            {showAddCategory && (() => {
              const trimmedName = newCategoryName.trim().toLowerCase();
              const existingCategory = trimmedName 
                ? filteredCategories.find((c) => c.name.toLowerCase() === trimmedName)
                : null;
              
              return (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-slate-500" />
                    <span className="text-sm font-medium">New {formData.type === 'income' ? 'Income' : 'Expense'} Category</span>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="e.g., Investments, Subscriptions"
                      className="flex-1"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateCategory();
                        }
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleCreateCategory}
                      disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                    >
                      {createCategoryMutation.isPending ? 'Adding...' : existingCategory ? 'Use' : 'Add'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setShowAddCategory(false);
                        setNewCategoryName('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                  {existingCategory && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      ✓ Category &quot;{existingCategory.name}&quot; already exists - click Use to select it
                    </p>
                  )}
                </div>
              );
            })()}
            
            <Select
              value={formData.categoryId || ''}
              onValueChange={(value) => {
                updateField('categoryId', value);
                clearError('categoryId');
              }}
            >
              <SelectTrigger className={errors.categoryId ? 'border-red-500' : ''}>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {filteredCategories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.categoryId && (
              <p className="text-sm text-red-500">{errors.categoryId}</p>
            )}
          </div>

          {/* Frequency and Interval */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="frequency">Frequency <span className="text-red-500">*</span></Label>
              <Select
                value={formData.frequency || 'monthly'}
                onValueChange={(value) => updateField('frequency', value as RecurringFrequency)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select frequency" />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="interval">Every N Periods</Label>
              <Input
                id="interval"
                type="number"
                min="1"
                max="12"
                value={formData.interval || 1}
                onChange={(e) => updateField('interval', parseInt(e.target.value))}
              />
            </div>
          </div>

          {/* Day of Month / Week */}
          {showDayOfMonth && (
            <div className="space-y-2">
              <Label htmlFor="dayOfMonth">Day of Month <span className="text-red-500">*</span></Label>
              <Input
                id="dayOfMonth"
                type="number"
                min="1"
                max="31"
                value={formData.dayOfMonth || ''}
                onChange={(e) => {
                  updateField('dayOfMonth', parseInt(e.target.value));
                  clearError('dayOfMonth');
                }}
                placeholder="1-31"
                className={errors.dayOfMonth ? 'border-red-500' : ''}
              />
              {errors.dayOfMonth && (
                <p className="text-sm text-red-500">{errors.dayOfMonth}</p>
              )}
            </div>
          )}

          {showDayOfWeek && (
            <div className="space-y-2">
              <Label htmlFor="dayOfWeek">Day of Week <span className="text-red-500">*</span></Label>
              <Select
                value={String(formData.dayOfWeek ?? '1')}
                onValueChange={(value) => {
                  updateField('dayOfWeek', parseInt(value));
                  clearError('dayOfWeek');
                }}
              >
                <SelectTrigger className={errors.dayOfWeek ? 'border-red-500' : ''}>
                  <SelectValue placeholder="Select day" />
                </SelectTrigger>
                <SelectContent>
                  {DAY_OF_WEEK_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.dayOfWeek && (
                <p className="text-sm text-red-500">{errors.dayOfWeek}</p>
              )}
            </div>
          )}

          {/* Start and End Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date <span className="text-red-500">*</span></Label>
              <Input
                id="startDate"
                type="date"
                value={formData.startDate || ''}
                onChange={(e) => {
                  updateField('startDate', e.target.value);
                  clearError('startDate');
                }}
                className={errors.startDate ? 'border-red-500' : ''}
              />
              {errors.startDate && (
                <p className="text-sm text-red-500">{errors.startDate}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">End Date (Optional)</Label>
              <Input
                id="endDate"
                type="date"
                value={formData.endDate || ''}
                onChange={(e) => updateField('endDate', e.target.value)}
              />
            </div>
          </div>

          {/* Optional Fields */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="merchant">Merchant (Optional)</Label>
              <Input
                id="merchant"
                value={formData.merchant || ''}
                onChange={(e) => updateField('merchant', e.target.value)}
                placeholder="e.g., Company Name, Bank"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Input
                id="notes"
                value={formData.notes || ''}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Additional notes"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Saving...' : editingRule ? 'Update Rule' : 'Create Rule'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Delete confirmation dialog
interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ruleName: string;
  onConfirm: () => Promise<void>;
  isLoading?: boolean;
}

export function DeleteConfirmDialog({
  open,
  onOpenChange,
  ruleName,
  onConfirm,
  isLoading,
}: DeleteConfirmDialogProps) {
  const handleConfirm = async () => {
    await onConfirm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <DialogTitle>Delete Recurring Rule</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete &quot;{ruleName}&quot;? This action cannot be undone.
            Future transactions will no longer be generated.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isLoading}
          >
            {isLoading ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

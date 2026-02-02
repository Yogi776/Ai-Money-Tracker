'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, Category, TransactionMode } from '@/lib/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, X, Check } from 'lucide-react';

// Default payment methods
const DEFAULT_PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Wallet',
];

interface QuickAddModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormData {
  type: 'expense' | 'income';
  amount: string;
  categoryId: string;
  merchant: string;
  notes: string;
  occurredAt: string;
  paymentMethod: string;
  transactionMode: TransactionMode | '';
}

export function QuickAddModal({ open, onOpenChange }: QuickAddModalProps) {
  const [formData, setFormData] = useState<FormData>({
    type: 'expense',
    amount: '',
    categoryId: '',
    merchant: '',
    notes: '',
    occurredAt: new Date().toISOString().slice(0, 16),
    paymentMethod: '',
    transactionMode: '',
  });
  const [errors, setErrors] = useState<{ amount?: string; categoryId?: string }>({});
  const [showSuccess, setShowSuccess] = useState(false);

  const queryClient = useQueryClient();

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.getCategories(),
    enabled: open,
  });

  const filteredCategories = categoriesData?.categories?.filter(
    (c: Category) => c.type === formData.type
  );

  const createMutation = useMutation({
    mutationFn: (data: FormData) =>
      api.createTransaction({
        type: data.type,
        amount: parseFloat(data.amount),
        categoryId: data.categoryId,
        merchant: data.merchant || undefined,
        notes: data.notes || undefined,
        occurredAt: new Date(data.occurredAt).toISOString(),
        paymentMethod: data.paymentMethod || undefined,
        transactionMode: data.transactionMode || undefined,
      }),
    onSuccess: () => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['summary'] });
      queryClient.invalidateQueries({ queryKey: ['categories-breakdown'] });
      queryClient.invalidateQueries({ queryKey: ['trends'] });
      
      // Show success feedback
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        resetForm();
        onOpenChange(false);
      }, 1000);
    },
    onError: (error: Error) => {
      setErrors({ ...errors, amount: error.message || 'Failed to create transaction' });
    },
  });

  const resetForm = () => {
    setFormData({
      type: 'expense',
      amount: '',
      categoryId: '',
      merchant: '',
      notes: '',
      occurredAt: new Date().toISOString().slice(0, 16),
      paymentMethod: '',
      transactionMode: '',
    });
    setErrors({});
  };

  const validateForm = (): boolean => {
    const newErrors: { amount?: string; categoryId?: string } = {};

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Amount is required';
    }
    if (!formData.categoryId) {
      newErrors.categoryId = 'Category is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    createMutation.mutate(formData);
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        {showSuccess ? (
          <div className="flex flex-col items-center justify-center py-8">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
              <Check className="w-8 h-8 text-green-600" />
            </div>
            <p className="text-lg font-medium">Transaction Added!</p>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Quick Add Transaction</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type Toggle */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'expense', categoryId: '' })}
                  className={`flex-1 py-2.5 px-4 rounded-lg font-medium transition-all text-sm ${
                    formData.type === 'expense'
                      ? 'bg-red-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: 'income', categoryId: '' })}
                  className={`flex-1 py-2.5 px-4 rounded-lg font-medium transition-all text-sm ${
                    formData.type === 'income'
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  Income
                </button>
              </div>

              {/* Amount */}
              <div className="space-y-2">
                <Label>Amount *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.amount}
                  onChange={(e) => {
                    setFormData({ ...formData, amount: e.target.value });
                    setErrors({ ...errors, amount: undefined });
                  }}
                  placeholder="0.00"
                  className={errors.amount ? 'border-red-500' : ''}
                  autoFocus
                />
                {errors.amount && <p className="text-sm text-red-500">{errors.amount}</p>}
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label>Category *</Label>
                <select
                  className={`w-full h-10 px-3 border rounded-md bg-background ${
                    errors.categoryId ? 'border-red-500' : ''
                  }`}
                  value={formData.categoryId}
                  onChange={(e) => {
                    setFormData({ ...formData, categoryId: e.target.value });
                    setErrors({ ...errors, categoryId: undefined });
                  }}
                >
                  <option value="">Select category</option>
                  {filteredCategories?.map((cat: Category) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId && <p className="text-sm text-red-500">{errors.categoryId}</p>}
              </div>

              {/* Date & Time */}
              <div className="space-y-2">
                <Label>Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={formData.occurredAt}
                  onChange={(e) => setFormData({ ...formData, occurredAt: e.target.value })}
                />
              </div>

              {/* Transaction Mode */}
              <div className="space-y-2">
                <Label>Mode</Label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mode"
                      checked={formData.transactionMode === 'online'}
                      onChange={() =>
                        setFormData({
                          ...formData,
                          transactionMode: 'online',
                          paymentMethod: formData.paymentMethod || 'UPI',
                        })
                      }
                      className="w-4 h-4"
                    />
                    <span className="text-sm">Online</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="mode"
                      checked={formData.transactionMode === 'offline'}
                      onChange={() =>
                        setFormData({
                          ...formData,
                          transactionMode: 'offline',
                          paymentMethod: formData.paymentMethod || 'Cash',
                        })
                      }
                      className="w-4 h-4"
                    />
                    <span className="text-sm">Offline</span>
                  </label>
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <select
                  className="w-full h-10 px-3 border rounded-md bg-background"
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                >
                  <option value="">Select</option>
                  {DEFAULT_PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              {/* Merchant */}
              <div className="space-y-2">
                <Label>Merchant (optional)</Label>
                <Input
                  value={formData.merchant}
                  onChange={(e) => setFormData({ ...formData, merchant: e.target.value })}
                  placeholder="e.g., Amazon, Swiggy"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending ? 'Adding...' : 'Add Transaction'}
                </Button>
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Transaction, Category, TransactionMode } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Trash2, Edit2, X, Zap } from 'lucide-react';
import { TransactionFilters, TransactionFilterValues, defaultFilterValues } from '@/components/transaction-filters';
import { Pagination, PaginationInfo } from '@/components/ui/pagination';
import { buildFilterParams } from '@/lib/filter-utils';
import Link from 'next/link';
import { PageSpinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import { toast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';

// Default options for payment methods
const DEFAULT_PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Wallet',
];

// Default options for platforms
const DEFAULT_PLATFORMS = [
  'PhonePe',
  'Google Pay',
  'Paytm',
  'BHIM',
  'Amazon Pay',
  'PayPal',
];

interface FormData {
  type: 'expense' | 'income';
  amount: string;
  categoryId: string;
  merchant: string;
  notes: string;
  occurredAt: string;
  paymentMethod: string;
  transactionMode: TransactionMode | '';
  platform: string;
}

interface FormErrors {
  amount?: string;
  categoryId?: string;
  occurredAt?: string;
  api?: string;
}

export default function TransactionsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    type: 'expense',
    amount: '',
    categoryId: '',
    merchant: '',
    notes: '',
    occurredAt: new Date().toISOString().slice(0, 16),
    paymentMethod: '',
    transactionMode: '',
    platform: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  // Filter and pagination state
  const [filters, setFilters] = useState<TransactionFilterValues>(defaultFilterValues);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Custom input states
  const [showCustomPayment, setShowCustomPayment] = useState(false);
  const [customPayment, setCustomPayment] = useState('');
  const [showCustomPlatform, setShowCustomPlatform] = useState(false);
  const [customPlatform, setCustomPlatform] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const queryClient = useQueryClient();

  // Build query params from filters
  const queryParams = useMemo(() => {
    return buildFilterParams({
      typeFilter: filters.typeFilter,
      categoryFilter: filters.categoryFilter,
      datePreset: filters.datePreset,
      customDateFrom: filters.customDateFrom,
      customDateTo: filters.customDateTo,
      amountPreset: filters.amountPreset,
      customMinAmount: filters.customMinAmount,
      customMaxAmount: filters.customMaxAmount,
      page,
      limit,
    });
  }, [filters, page, limit]);

  const { data: transactionsData, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.transactions.list(queryParams),
    queryFn: () => api.getTransactions(queryParams),
  });

  const { data: categoriesData } = useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: () => api.getCategories(),
  });

  // Validation function
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Amount validation
    if (!formData.amount) {
      newErrors.amount = 'Amount is required';
    } else if (parseFloat(formData.amount) <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    } else if (isNaN(parseFloat(formData.amount))) {
      newErrors.amount = 'Please enter a valid number';
    }

    // Category validation
    if (!formData.categoryId) {
      newErrors.categoryId = 'Please select a category';
    }

    // Date validation
    if (!formData.occurredAt) {
      newErrors.occurredAt = 'Date & time is required';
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

  // Create category mutation
  const createCategoryMutation = useMutation({
    mutationFn: (data: { name: string; type: 'expense' | 'income' }) => api.createCategory(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
      if (response.category?.id) {
        setFormData({ ...formData, categoryId: response.category.id });
        clearError('categoryId');
      }
      setShowAddCategory(false);
      setNewCategoryName('');
      toast({ title: 'Category created', variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Invalidate only essential queries after transaction changes
  // Other queries (categories-breakdown, trends, top-merchants, forecast) will refresh
  // when user navigates to those pages, reducing unnecessary network requests
  const invalidateAllQueries = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.forecast.all });
  };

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
        platform: data.transactionMode === 'online' ? (data.platform || undefined) : undefined,
      }),
    onSuccess: () => {
      invalidateAllQueries();
      resetForm();
      toast({ title: 'Transaction created', variant: 'success' });
    },
    onError: (error: Error) => {
      setErrors({ ...errors, api: error.message || 'Failed to create transaction' });
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FormData }) =>
      api.updateTransaction(id, {
        type: data.type,
        amount: parseFloat(data.amount),
        categoryId: data.categoryId,
        merchant: data.merchant || undefined,
        notes: data.notes || undefined,
        occurredAt: new Date(data.occurredAt).toISOString(),
        paymentMethod: data.paymentMethod || undefined,
        transactionMode: data.transactionMode || undefined,
        platform: data.transactionMode === 'online' ? (data.platform || undefined) : undefined,
      }),
    onSuccess: () => {
      invalidateAllQueries();
      resetForm();
      toast({ title: 'Transaction updated', variant: 'success' });
    },
    onError: (error: Error) => {
      setErrors({ ...errors, api: error.message || 'Failed to update transaction' });
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteTransaction(id),
    onSuccess: () => {
      invalidateAllQueries();
      toast({ title: 'Transaction deleted', variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      type: 'expense',
      amount: '',
      categoryId: '',
      merchant: '',
      notes: '',
      occurredAt: new Date().toISOString().slice(0, 16),
      paymentMethod: '',
      transactionMode: '',
      platform: '',
    });
    setErrors({});
    setShowCustomPayment(false);
    setCustomPayment('');
    setShowCustomPlatform(false);
    setCustomPlatform('');
    setShowAddCategory(false);
    setNewCategoryName('');
  };

  const handleEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setFormData({
      type: tx.type,
      amount: tx.amount.toString(),
      categoryId: tx.categoryId,
      merchant: tx.merchant || '',
      notes: tx.notes || '',
      occurredAt: new Date(tx.occurredAt).toISOString().slice(0, 16),
      paymentMethod: tx.paymentMethod || '',
      transactionMode: tx.transactionMode || '',
      platform: tx.platform || '',
    });
    setErrors({});
    // Check if payment method is custom
    if (tx.paymentMethod && !DEFAULT_PAYMENT_METHODS.includes(tx.paymentMethod)) {
      setShowCustomPayment(true);
      setCustomPayment(tx.paymentMethod);
    }
    // Check if platform is custom
    if (tx.platform && !DEFAULT_PLATFORMS.includes(tx.platform)) {
      setShowCustomPlatform(true);
      setCustomPlatform(tx.platform);
    }
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clear API error before validation
    setErrors({ ...errors, api: undefined });
    
    // Validate form
    if (!validateForm()) {
      return;
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handlePaymentMethodChange = (value: string) => {
    if (value === 'custom') {
      setShowCustomPayment(true);
      setFormData({ ...formData, paymentMethod: '' });
    } else {
      setShowCustomPayment(false);
      setCustomPayment('');
      setFormData({ ...formData, paymentMethod: value });
    }
  };

  const handleCustomPaymentAdd = () => {
    if (customPayment.trim()) {
      setFormData({ ...formData, paymentMethod: customPayment.trim() });
      setShowCustomPayment(false);
    }
  };

  const handlePlatformChange = (value: string) => {
    if (value === 'custom') {
      setShowCustomPlatform(true);
      setFormData({ ...formData, platform: '' });
    } else {
      setShowCustomPlatform(false);
      setCustomPlatform('');
      setFormData({ ...formData, platform: value });
    }
  };

  const handleCustomPlatformAdd = () => {
    if (customPlatform.trim()) {
      setFormData({ ...formData, platform: customPlatform.trim() });
      setShowCustomPlatform(false);
    }
  };

  const handleTransactionModeChange = (mode: TransactionMode) => {
    const updates: Partial<FormData> = { transactionMode: mode };
    // Set defaults based on mode
    if (mode === 'offline' && !formData.paymentMethod) {
      updates.paymentMethod = 'Cash';
    } else if (mode === 'online' && !formData.paymentMethod) {
      updates.paymentMethod = 'UPI';
    }
    // Clear platform if switching to offline
    if (mode === 'offline') {
      updates.platform = '';
      setShowCustomPlatform(false);
      setCustomPlatform('');
    }
    setFormData({ ...formData, ...updates });
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim() || !formData.type) return;
    
    const trimmedName = newCategoryName.trim().toLowerCase();
    
    // Check if category already exists
    const existingCategory = filteredCategories?.find(
      (c) => c.name.toLowerCase() === trimmedName
    );
    
    if (existingCategory) {
      setFormData({ ...formData, categoryId: existingCategory.id });
      clearError('categoryId');
      setShowAddCategory(false);
      setNewCategoryName('');
      return;
    }
    
    await createCategoryMutation.mutateAsync({
      name: newCategoryName.trim(),
      type: formData.type,
    });
  };

  const filteredCategories = categoriesData?.categories?.filter(
    (c: Category) => c.type === formData.type
  );

  // Handle filter changes - reset to page 1
  const handleFilterChange = (newFilters: TransactionFilterValues) => {
    setFilters(newFilters);
    setPage(1);
  };

  // Handle page size change - reset to page 1
  const handleLimitChange = (newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  };

  // Build pagination info
  const paginationInfo: PaginationInfo = transactionsData?.pagination || {
    page: 1,
    limit: limit,
    total: 0,
    totalPages: 1,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Daily Expense</h1>
          <p className="text-muted-foreground mt-1">Track your daily income and expenses</p>
        </div>
        <Link
          href="/smart-tracker"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Zap className="h-4 w-4" />
          Smart Tracker
        </Link>
      </div>

        <div className="space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => {
              if (!showForm) {
                resetForm();
                setShowForm(true);
              } else {
                setShowForm(false);
              }
            }}>
              <Plus className="mr-2 h-4 w-4" />
              Add Transaction
            </Button>
          </div>

      {/* Filters */}
      <TransactionFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        categories={categoriesData?.categories || []}
        filterType="all"
      />

      {/* Add/Edit Form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Edit Transaction' : 'Add Transaction'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* API Error Display */}
              {errors.api && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
                  {errors.api}
                </div>
              )}

              {/* Type Selection - Prominent Toggle */}
              <div className="space-y-2 mb-4">
                <Label className="text-base font-semibold">Transaction Type <span className="text-destructive">*</span></Label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({ ...formData, type: 'expense', categoryId: '' });
                      clearError('categoryId');
                    }}
                    className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all ${
                      formData.type === 'expense'
                        ? 'bg-destructive text-white ring-2 ring-destructive ring-offset-2'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`}
                  >
                    💸 Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData({ ...formData, type: 'income', categoryId: '' });
                      clearError('categoryId');
                    }}
                    className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all ${
                      formData.type === 'income'
                        ? 'bg-success text-white ring-2 ring-success ring-offset-2'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`}
                  >
                    💰 Income
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {formData.type === 'income' 
                    ? '✓ Recording income (salary, freelance, etc.)' 
                    : '✓ Recording expense (purchases, bills, etc.)'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

                {/* Amount */}
                <div className="space-y-2">
                  <Label>Amount <span className="text-destructive">*</span></Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formData.amount}
                    onChange={(e) => {
                      setFormData({ ...formData, amount: e.target.value });
                      clearError('amount');
                    }}
                    className={errors.amount ? 'border-destructive' : ''}
                    placeholder="0.00"
                  />
                  {errors.amount && (
                    <p className="text-sm text-destructive">{errors.amount}</p>
                  )}
                </div>

                {/* Date & Time */}
                <div className="space-y-2">
                  <Label>Date & Time <span className="text-destructive">*</span></Label>
                  <Input
                    type="datetime-local"
                    value={formData.occurredAt}
                    onChange={(e) => {
                      setFormData({ ...formData, occurredAt: e.target.value });
                      clearError('occurredAt');
                    }}
                    className={errors.occurredAt ? 'border-destructive' : ''}
                  />
                  {errors.occurredAt && (
                    <p className="text-sm text-destructive">{errors.occurredAt}</p>
                  )}
                </div>

                {/* Category with Add New option */}
                <div className="space-y-2">
                  <Label>Category <span className="text-destructive">*</span></Label>
                  {!showAddCategory ? (
                    <div className="flex gap-2">
                      <select
                        className={`flex-1 h-10 px-3 border rounded-md bg-background ${errors.categoryId ? 'border-destructive' : ''}`}
                        value={formData.categoryId}
                        onChange={(e) => {
                          setFormData({ ...formData, categoryId: e.target.value });
                          clearError('categoryId');
                        }}
                      >
                        <option value="">Select category</option>
                        {filteredCategories?.map((cat: Category) => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setShowAddCategory(true)}
                        title="Add new category"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="New category name"
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="icon"
                        onClick={handleCreateCategory}
                        disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setShowAddCategory(false);
                          setNewCategoryName('');
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  {errors.categoryId && (
                    <p className="text-sm text-destructive">{errors.categoryId}</p>
                  )}
                </div>

                {/* Transaction Mode */}
                <div className="space-y-2">
                  <Label>Transaction Mode</Label>
                  <div className="flex gap-4 h-10 items-center">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="transactionMode"
                        value="online"
                        checked={formData.transactionMode === 'online'}
                        onChange={() => handleTransactionModeChange('online')}
                        className="w-4 h-4"
                      />
                      <span>Online</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="transactionMode"
                        value="offline"
                        checked={formData.transactionMode === 'offline'}
                        onChange={() => handleTransactionModeChange('offline')}
                        className="w-4 h-4"
                      />
                      <span>Offline</span>
                    </label>
                  </div>
                </div>

                {/* Payment Method */}
                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  {!showCustomPayment ? (
                    <select
                      className="w-full h-10 px-3 border rounded-md bg-background"
                      value={formData.paymentMethod}
                      onChange={(e) => handlePaymentMethodChange(e.target.value)}
                    >
                      <option value="">Select payment method</option>
                      {DEFAULT_PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>{method}</option>
                      ))}
                      <option value="custom">+ Add Custom</option>
                    </select>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={customPayment}
                        onChange={(e) => setCustomPayment(e.target.value)}
                        placeholder="Custom payment method"
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="icon"
                        onClick={handleCustomPaymentAdd}
                        disabled={!customPayment.trim()}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setShowCustomPayment(false);
                          setCustomPayment('');
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Platform (only shown for online transactions) */}
                {formData.transactionMode === 'online' && (
                  <div className="space-y-2">
                    <Label>Platform</Label>
                    {!showCustomPlatform ? (
                      <select
                        className="w-full h-10 px-3 border rounded-md bg-background"
                        value={formData.platform}
                        onChange={(e) => handlePlatformChange(e.target.value)}
                      >
                        <option value="">Select platform</option>
                        {DEFAULT_PLATFORMS.map((platform) => (
                          <option key={platform} value={platform}>{platform}</option>
                        ))}
                        <option value="custom">+ Add Custom</option>
                      </select>
                    ) : (
                      <div className="flex gap-2">
                        <Input
                          value={customPlatform}
                          onChange={(e) => setCustomPlatform(e.target.value)}
                          placeholder="Custom platform"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon"
                          onClick={handleCustomPlatformAdd}
                          disabled={!customPlatform.trim()}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            setShowCustomPlatform(false);
                            setCustomPlatform('');
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Merchant */}
                <div className="space-y-2">
                  <Label>Merchant</Label>
                  <Input
                    value={formData.merchant}
                    onChange={(e) => setFormData({ ...formData, merchant: e.target.value })}
                    placeholder="e.g., Amazon, Swiggy"
                  />
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <Label>Notes</Label>
                  <Input
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Optional notes"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {createMutation.isPending || updateMutation.isPending ? 'Saving...' : (editingId ? 'Update' : 'Add')} Transaction
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Daily Expense List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <PageSpinner />
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} />
          ) : transactionsData?.transactions?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No transactions yet. Add your first transaction!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3">Date</th>
                    <th className="text-left py-3">Category</th>
                    <th className="text-left py-3">Merchant</th>
                    <th className="text-left py-3">Mode</th>
                    <th className="text-left py-3">Payment</th>
                    <th className="text-right py-3">Amount</th>
                    <th className="text-right py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionsData?.transactions?.map((tx: Transaction) => (
                    <tr key={tx.id} className="border-b hover:bg-muted/50">
                      <td className="py-3">{formatDate(tx.occurredAt)}</td>
                      <td className="py-3">{tx.category?.name || 'Unknown'}</td>
                      <td className="py-3">{tx.merchant || '-'}</td>
                      <td className="py-3">
                        {tx.transactionMode ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            tx.transactionMode === 'online' 
                              ? 'bg-info/10 text-info' 
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                          }`}>
                            {tx.transactionMode === 'online' ? 'Online' : 'Offline'}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="py-3">
                        <div className="flex flex-col">
                          <span>{tx.paymentMethod || '-'}</span>
                          {tx.platform && (
                            <span className="text-xs text-muted-foreground">{tx.platform}</span>
                          )}
                        </div>
                      </td>
                      <td className={`py-3 text-right font-medium ${tx.type === 'income' ? 'text-success' : 'text-destructive'}`}>
                        {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(tx)}
                          aria-label="Edit transaction"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteId(tx.id)}
                          disabled={deleteMutation.isPending}
                          className={deleteMutation.isPending ? 'opacity-50 cursor-not-allowed' : ''}
                          aria-label="Delete transaction"
                        >
                          {deleteMutation.isPending ? (
                            <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {(transactionsData?.transactions?.length ?? 0) > 0 && (
            <Pagination
              pagination={paginationInfo}
              onPageChange={setPage}
              onLimitChange={handleLimitChange}
            />
          )}
        </CardContent>
      </Card>
        </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Transaction</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this transaction? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteId) {
                  deleteMutation.mutate(deleteId);
                  setDeleteId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

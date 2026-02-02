'use client';

import { Category } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Filter, X } from 'lucide-react';

export interface SearchFilterValues {
  type?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  paymentMethod?: string;
  platform?: string;
  transactionMode?: string;
}

interface SearchFiltersProps {
  filters: SearchFilterValues;
  onFilterChange: (key: keyof SearchFilterValues, value: string | number | undefined) => void;
  onClearFilters: () => void;
  categories: Category[];
  isLoading?: boolean;
  className?: string;
}

// Date presets
const DATE_PRESETS = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Last 30 Days', value: '30days' },
  { label: 'Last 90 Days', value: '90days' },
  { label: 'This Year', value: 'year' },
];

// Payment methods
const PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Other'];

// Platforms
const PLATFORMS = ['PhonePay', 'GPay', 'Paytm', 'BHIM', 'Amazon Pay', 'Other'];

export function SearchFilters({
  filters,
  onFilterChange,
  onClearFilters,
  categories,
  isLoading = false,
  className = '',
}: SearchFiltersProps) {
  const hasActiveFilters = Object.values(filters).some(v => v !== undefined && v !== '');

  const applyDatePreset = (preset: string) => {
    const now = new Date();
    const to = now.toISOString().split('T')[0];
    let from: string;

    switch (preset) {
      case 'today':
        from = to;
        break;
      case 'week':
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        from = weekStart.toISOString().split('T')[0];
        break;
      case 'month':
        from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        break;
      case '30days':
        from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        break;
      case '90days':
        from = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        break;
      case 'year':
        from = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
        break;
      default:
        return;
    }

    onFilterChange('from', from);
    onFilterChange('to', to);
  };

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4" />
          <span className="font-medium">Filters</span>
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClearFilters}>
            <X className="h-4 w-4 mr-1" />
            Clear
          </Button>
        )}
      </div>

      <div className="space-y-4">
        {/* Transaction Type */}
        <div>
          <Label htmlFor="filter-type" className="text-sm">Type</Label>
          <Select
            value={filters.type || ''}
            onValueChange={(val) => onFilterChange('type', val || undefined)}
          >
            <SelectTrigger id="filter-type" aria-label="Transaction type filter">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All types</SelectItem>
              <SelectItem value="expense">Expense</SelectItem>
              <SelectItem value="income">Income</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Category */}
        <div>
          <Label htmlFor="filter-category" className="text-sm">Category</Label>
          <Select
            value={filters.categoryId || ''}
            onValueChange={(val) => onFilterChange('categoryId', val || undefined)}
          >
            <SelectTrigger id="filter-category" aria-label="Category filter">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date Range */}
        <div>
          <Label className="text-sm">Date Range</Label>
          <div className="flex flex-wrap gap-1 mb-2">
            {DATE_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={() => applyDatePreset(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Input
                type="date"
                value={filters.from || ''}
                onChange={(e) => onFilterChange('from', e.target.value || undefined)}
                aria-label="From date"
              />
            </div>
            <div>
              <Input
                type="date"
                value={filters.to || ''}
                onChange={(e) => onFilterChange('to', e.target.value || undefined)}
                aria-label="To date"
              />
            </div>
          </div>
        </div>

        {/* Amount Range */}
        <div>
          <Label className="text-sm">Amount Range</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              placeholder="Min"
              value={filters.minAmount || ''}
              onChange={(e) => onFilterChange('minAmount', e.target.value ? Number(e.target.value) : undefined)}
              aria-label="Minimum amount"
            />
            <Input
              type="number"
              placeholder="Max"
              value={filters.maxAmount || ''}
              onChange={(e) => onFilterChange('maxAmount', e.target.value ? Number(e.target.value) : undefined)}
              aria-label="Maximum amount"
            />
          </div>
        </div>

        {/* Payment Method */}
        <div>
          <Label htmlFor="filter-payment" className="text-sm">Payment Method</Label>
          <Select
            value={filters.paymentMethod || ''}
            onValueChange={(val) => onFilterChange('paymentMethod', val || undefined)}
          >
            <SelectTrigger id="filter-payment" aria-label="Payment method filter">
              <SelectValue placeholder="All methods" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All methods</SelectItem>
              {PAYMENT_METHODS.map((method) => (
                <SelectItem key={method} value={method}>{method}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Platform */}
        <div>
          <Label htmlFor="filter-platform" className="text-sm">Platform</Label>
          <Select
            value={filters.platform || ''}
            onValueChange={(val) => onFilterChange('platform', val || undefined)}
          >
            <SelectTrigger id="filter-platform" aria-label="Platform filter">
              <SelectValue placeholder="All platforms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All platforms</SelectItem>
              {PLATFORMS.map((platform) => (
                <SelectItem key={platform} value={platform}>{platform}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Transaction Mode */}
        <div>
          <Label htmlFor="filter-mode" className="text-sm">Mode</Label>
          <Select
            value={filters.transactionMode || ''}
            onValueChange={(val) => onFilterChange('transactionMode', val || undefined)}
          >
            <SelectTrigger id="filter-mode" aria-label="Transaction mode filter">
              <SelectValue placeholder="All modes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All modes</SelectItem>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="offline">Offline</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

export default SearchFilters;

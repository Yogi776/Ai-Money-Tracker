'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Category } from '@/lib/api';
import { 
  DATE_PRESETS, 
  AMOUNT_PRESETS, 
  TYPE_OPTIONS,
  hasActiveFilters 
} from '@/lib/filter-utils';
import { Filter, X, ChevronDown, ChevronUp, Calendar, IndianRupee } from 'lucide-react';

export interface TransactionFilterValues {
  typeFilter: string;
  categoryFilter: string;
  datePreset: string;
  customDateFrom: string;
  customDateTo: string;
  amountPreset: string;
  customMinAmount: string;
  customMaxAmount: string;
}

interface TransactionFiltersProps {
  filters: TransactionFilterValues;
  onFilterChange: (filters: TransactionFilterValues) => void;
  categories: Category[];
  filterType: 'expense' | 'income' | 'all';
}

export function TransactionFilters({
  filters,
  onFilterChange,
  categories,
  filterType,
}: TransactionFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const updateFilter = (key: keyof TransactionFilterValues, value: string) => {
    onFilterChange({ ...filters, [key]: value });
  };

  const clearFilters = () => {
    onFilterChange({
      typeFilter: 'all',
      categoryFilter: 'all',
      datePreset: 'all',
      customDateFrom: '',
      customDateTo: '',
      amountPreset: 'all',
      customMinAmount: '',
      customMaxAmount: '',
    });
  };

  const filteredCategories = categories.filter((c) => {
    if (filterType === 'all' || filters.typeFilter === 'all') return true;
    return c.type === filters.typeFilter;
  });

  const isActive = hasActiveFilters({
    typeFilter: filters.typeFilter,
    categoryFilter: filters.categoryFilter,
    datePreset: filters.datePreset,
    amountPreset: filters.amountPreset,
  });

  return (
    <div className="bg-card border rounded-lg">
      {/* Filter Header */}
      <div className="flex items-center justify-between p-4">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
        >
          <Filter size={16} />
          <span>Filters</span>
          {isActive && (
            <span className="bg-primary text-primary-foreground text-xs px-2 py-0.5 rounded-full">
              Active
            </span>
          )}
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {isActive && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
            <X size={14} className="mr-1" />
            Clear All
          </Button>
        )}
      </div>

      {/* Expandable Filter Panel */}
      {isExpanded && (
        <div className="p-4 pt-0 border-t">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Type Filter */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Type</Label>
              <select
                className="w-full h-9 px-3 border rounded-md bg-background text-sm"
                value={filters.typeFilter}
                onChange={(e) => {
                  updateFilter('typeFilter', e.target.value);
                  // Reset category when type changes
                  if (e.target.value !== 'all') {
                    updateFilter('categoryFilter', 'all');
                  }
                }}
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Category</Label>
              <select
                className="w-full h-9 px-3 border rounded-md bg-background text-sm"
                value={filters.categoryFilter}
                onChange={(e) => updateFilter('categoryFilter', e.target.value)}
              >
                <option value="all">All Categories</option>
                {filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Filter */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar size={12} /> Date Range
              </Label>
              <select
                className="w-full h-9 px-3 border rounded-md bg-background text-sm"
                value={filters.datePreset}
                onChange={(e) => updateFilter('datePreset', e.target.value)}
              >
                {DATE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Amount Filter */}
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1">
                <IndianRupee size={12} /> Amount Range
              </Label>
              <select
                className="w-full h-9 px-3 border rounded-md bg-background text-sm"
                value={filters.amountPreset}
                onChange={(e) => updateFilter('amountPreset', e.target.value)}
              >
                {AMOUNT_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Date Range */}
          {filters.datePreset === 'custom' && (
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">From Date</Label>
                <Input
                  type="date"
                  value={filters.customDateFrom}
                  onChange={(e) => updateFilter('customDateFrom', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">To Date</Label>
                <Input
                  type="date"
                  value={filters.customDateTo}
                  onChange={(e) => updateFilter('customDateTo', e.target.value)}
                  className="h-9"
                />
              </div>
            </div>
          )}

          {/* Custom Amount Range */}
          {filters.amountPreset === 'custom' && (
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Min Amount</Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={filters.customMinAmount}
                  onChange={(e) => updateFilter('customMinAmount', e.target.value)}
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Max Amount</Label>
                <Input
                  type="number"
                  placeholder="No limit"
                  value={filters.customMaxAmount}
                  onChange={(e) => updateFilter('customMaxAmount', e.target.value)}
                  className="h-9"
                />
              </div>
            </div>
          )}

          {/* Active Filters Summary */}
          {isActive && (
            <div className="mt-4 flex flex-wrap gap-2">
              {filters.typeFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 text-xs rounded-full">
                  {TYPE_OPTIONS.find((o) => o.id === filters.typeFilter)?.label}
                  <button
                    onClick={() => updateFilter('typeFilter', 'all')}
                    className="hover:bg-blue-200 dark:hover:bg-blue-800 rounded-full p-0.5"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.categoryFilter !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 text-xs rounded-full">
                  {filteredCategories.find((c) => c.id === filters.categoryFilter)?.name || 'Category'}
                  <button
                    onClick={() => updateFilter('categoryFilter', 'all')}
                    className="hover:bg-green-200 dark:hover:bg-green-800 rounded-full p-0.5"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.datePreset !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 text-xs rounded-full">
                  {DATE_PRESETS.find((p) => p.id === filters.datePreset)?.label}
                  <button
                    onClick={() => {
                      updateFilter('datePreset', 'all');
                      updateFilter('customDateFrom', '');
                      updateFilter('customDateTo', '');
                    }}
                    className="hover:bg-purple-200 dark:hover:bg-purple-800 rounded-full p-0.5"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.amountPreset !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 text-xs rounded-full">
                  {AMOUNT_PRESETS.find((p) => p.id === filters.amountPreset)?.label}
                  <button
                    onClick={() => {
                      updateFilter('amountPreset', 'all');
                      updateFilter('customMinAmount', '');
                      updateFilter('customMaxAmount', '');
                    }}
                    className="hover:bg-orange-200 dark:hover:bg-orange-800 rounded-full p-0.5"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Default filter values
export const defaultFilterValues: TransactionFilterValues = {
  typeFilter: 'all',
  categoryFilter: 'all',
  datePreset: 'all',
  customDateFrom: '',
  customDateTo: '',
  amountPreset: 'all',
  customMinAmount: '',
  customMaxAmount: '',
};

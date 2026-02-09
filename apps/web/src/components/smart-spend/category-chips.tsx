'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Plus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface CategoryChipsProps {
  selected: string[];
  onToggle: (category: string) => void;
  onClear: () => void;
}

const CHIP_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
];

const CHIP_SELECTED = [
  'bg-blue-600 text-white dark:bg-blue-500',
  'bg-emerald-600 text-white dark:bg-emerald-500',
  'bg-purple-600 text-white dark:bg-purple-500',
  'bg-amber-600 text-white dark:bg-amber-500',
  'bg-rose-600 text-white dark:bg-rose-500',
  'bg-cyan-600 text-white dark:bg-cyan-500',
];

export function CategoryChips({ selected, onToggle, onClear }: CategoryChipsProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: queryKeys.chat.categories(),
    queryFn: () => api.getChatCategories(),
    staleTime: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: (name: string) => api.createCategory({ name, type: 'expense' }),
    onSuccess: (_, name) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.chat.categories() });
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all });
      setNewName('');
      setShowCreate(false);
      onToggle(name);
    },
  });

  const categories = data?.categories || [];

  return (
    <div className="space-y-1.5">
      {/* Selected count + clear */}
      {selected.length > 0 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] text-muted-foreground">
            {selected.length} categor{selected.length === 1 ? 'y' : 'ies'} selected — type amount for each below
          </span>
          <button
            onClick={onClear}
            className="text-[10px] text-muted-foreground hover:text-destructive flex items-center gap-0.5 transition-colors"
            aria-label="Clear selection"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        </div>
      )}

      {/* Chips */}
      <div className="flex flex-wrap items-center gap-1.5 px-1">
        {categories.slice(0, 8).map((cat, i) => {
          const isSelected = selected.includes(cat);
          return (
            <button
              key={cat}
              onClick={() => onToggle(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all hover:scale-105 active:scale-95 ${
                isSelected
                  ? CHIP_SELECTED[i % CHIP_SELECTED.length] + ' ring-2 ring-offset-1 ring-offset-background ring-current shadow-sm'
                  : CHIP_COLORS[i % CHIP_COLORS.length]
              }`}
              aria-label={isSelected ? `Deselect ${cat}` : `Select ${cat}`}
              aria-pressed={isSelected}
            >
              {isSelected && <Check className="h-3 w-3 inline mr-1 -ml-0.5" />}
              {cat}
            </button>
          );
        })}

        {showCreate ? (
          <div className="flex items-center gap-1">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Category name"
              className="h-7 w-28 text-xs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newName.trim()) {
                  createMutation.mutate(newName.trim());
                }
                if (e.key === 'Escape') {
                  setShowCreate(false);
                  setNewName('');
                }
              }}
              aria-label="New category name"
            />
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={() => {
                if (newName.trim()) createMutation.mutate(newName.trim());
              }}
              disabled={!newName.trim() || createMutation.isPending}
              aria-label="Create category"
            >
              <Check className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border border-dashed border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-primary transition-colors"
            aria-label="Create new category"
          >
            <Plus className="h-3 w-3" />
            New
          </button>
        )}
      </div>
    </div>
  );
}

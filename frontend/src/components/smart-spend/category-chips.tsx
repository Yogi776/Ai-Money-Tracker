'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { Plus, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface CategoryChipsProps {
  onSelect: (category: string) => void;
}

const CHIP_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
];

export function CategoryChips({ onSelect }: CategoryChipsProps) {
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
      onSelect(name);
    },
  });

  const categories = data?.categories || [];

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1">
      {categories.slice(0, 6).map((cat, i) => (
        <button
          key={cat}
          onClick={() => onSelect(cat)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-all hover:scale-105 active:scale-95 ${CHIP_COLORS[i % CHIP_COLORS.length]}`}
          aria-label={`Add ${cat} expense`}
        >
          {cat}
        </button>
      ))}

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
  );
}

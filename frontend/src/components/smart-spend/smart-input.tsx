'use client';

import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SmartInputProps {
  onSend: (message: string) => void;
  isPending: boolean;
  conversationState: string;
  selectedCategories: string[];
}

// Simple client-side preview detection
function detectPreview(text: string): { amount?: string; category?: string } | null {
  if (!text.trim()) return null;

  const result: { amount?: string; category?: string } = {};

  // Detect amount
  const amountMatch = text.match(/(?:₹|rs\.?\s*)?(\d{1,9}(?:,\d{3})*(?:\.\d{1,2})?)/i);
  if (amountMatch) {
    result.amount = `₹${Number(amountMatch[1].replace(/,/g, '')).toLocaleString('en-IN')}`;
  }

  // Detect category keyword
  const catPatterns: Record<string, RegExp> = {
    Food: /\b(food|lunch|dinner|breakfast|coffee|tea|snack|biryani|pizza|chai|dosa|restaurant|swiggy|zomato)\b/i,
    Transport: /\b(uber|ola|cab|taxi|metro|bus|fuel|petrol|auto|rapido|train)\b/i,
    Shopping: /\b(shopping|amazon|flipkart|myntra|clothes|shoes|electronics)\b/i,
    Bills: /\b(bill|electricity|water|internet|wifi|recharge|rent|phone)\b/i,
    Entertainment: /\b(movie|netflix|spotify|game|party|concert|hotstar)\b/i,
    Healthcare: /\b(medical|doctor|hospital|gym|medicine|pharmacy)\b/i,
    Education: /\b(course|book|tuition|exam|study|udemy)\b/i,
  };

  for (const [cat, regex] of Object.entries(catPatterns)) {
    if (regex.test(text)) {
      result.category = cat;
      break;
    }
  }

  return result.amount || result.category ? result : null;
}

// Rotating placeholder pool for IDLE state
const IDLE_PLACEHOLDERS = [
  'Type "lunch 200" or tap categories above...',
  'What did you spend on? e.g. "groceries 800"',
  '"coffee 50 and metro 30" — I handle multiple!',
  '"lunch with team 450 at restaurant"',
  '"uber 200, groceries 600" — list them all!',
  'Tap a category or type "dinner 350"...',
  '"petrol 500" or "recharge 399"...',
];

function getPlaceholder(state: string, hasCategories: boolean): string {
  if (hasCategories) {
    return 'Enter amounts: "200, 150" or "food=200, transport=150"';
  }
  switch (state) {
    case 'AWAITING_CONFIRMATION':
      return 'Type "yes" to save or "edit" to change...';
    case 'COLLECTING_MISSING_FIELDS':
      return 'Enter the missing info...';
    case 'AWAITING_CORRECTION_CHOICE':
      return 'Replace or add new?';
    default:
      // Return a rotating placeholder
      return IDLE_PLACEHOLDERS[Math.floor(Date.now() / 10000) % IDLE_PLACEHOLDERS.length];
  }
}

// Conversation starter chips shown when idle
const CONVERSATION_STARTERS = [
  'What did I spend today?',
  "How's my budget?",
  "Log yesterday's expenses",
];

export function SmartInput({ onSend, isPending, conversationState, selectedCategories }: SmartInputProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = selectedCategories.length === 0 ? detectPreview(input) : null;
  const hasCategories = selectedCategories.length > 0;

  // Force re-render for rotating placeholder
  const [, setTick] = useState(0);
  useEffect(() => {
    if (conversationState === 'IDLE' && !hasCategories) {
      const interval = setInterval(() => setTick(t => t + 1), 10000);
      return () => clearInterval(interval);
    }
  }, [conversationState, hasCategories]);

  // Focus input when categories change
  useEffect(() => {
    if (selectedCategories.length > 0) {
      inputRef.current?.focus();
    }
  }, [selectedCategories]);

  const handleSend = () => {
    if (isPending) return;

    let message = '';

    if (hasCategories && input.trim()) {
      // Parse amounts from input and pair with selected categories
      const amounts = input.match(/\d+(?:,\d{3})*(?:\.\d{1,2})?/g) || [];

      if (amounts.length === 1 && selectedCategories.length > 1) {
        // Single amount → apply to all categories
        const amt = amounts[0];
        message = selectedCategories.map((cat) => `${cat}=${amt}`).join(', ');
      } else if (amounts.length >= selectedCategories.length) {
        // Multiple amounts → pair with categories in order
        message = selectedCategories.map((cat, i) => `${cat}=${amounts[i]}`).join(', ');
      } else {
        // Partial amounts → pair what we can, leave rest for AI
        message = selectedCategories
          .map((cat, i) => (amounts[i] ? `${cat}=${amounts[i]}` : cat))
          .join(', ') + (input.trim() ? ` ${input.trim()}` : '');
      }
    } else if (input.trim()) {
      message = input.trim();
    }

    if (!message) return;

    onSend(message);
    setInput('');
  };

  return (
    <div className="space-y-1.5">
      {/* Conversation starters (only when idle and no input) */}
      {conversationState === 'IDLE' && !hasCategories && !input.trim() && (
        <div className="flex items-center gap-1.5 px-2 flex-wrap">
          {CONVERSATION_STARTERS.map((starter) => (
            <button
              key={starter}
              onClick={() => onSend(starter)}
              disabled={isPending}
              className="px-2.5 py-1 rounded-full text-[10px] font-medium border border-dashed border-muted-foreground/30 text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-colors disabled:opacity-50"
            >
              {starter}
            </button>
          ))}
        </div>
      )}

      {/* Selected categories as tags */}
      {hasCategories && (
        <div className="flex items-center gap-1.5 px-2 flex-wrap" role="status" aria-live="polite">
          {selectedCategories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-medium"
            >
              {cat}
            </span>
          ))}
          <span className="text-[10px] text-muted-foreground">
            + enter amount{selectedCategories.length > 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Live preview (only when no categories selected) */}
      {preview && (
        <div className="flex items-center gap-1.5 px-2" role="status" aria-live="polite">
          {preview.category && (
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-medium">
              {preview.category}
            </span>
          )}
          {preview.amount && (
            <span className="px-2 py-0.5 rounded-full bg-muted text-[10px] font-semibold">
              {preview.amount}
            </span>
          )}
        </div>
      )}

      {/* Input */}
      <div className="flex items-center gap-2 px-2">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={getPlaceholder(conversationState, hasCategories)}
          disabled={isPending}
          className="flex-1 bg-transparent border-0 outline-none text-sm placeholder:text-muted-foreground/60 disabled:opacity-50"
          aria-label="Expense message"
        />
        <Button
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full"
          onClick={handleSend}
          disabled={(!input.trim() && !hasCategories) || isPending}
          aria-label="Send message"
        >
          {isPending ? (
            <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Helper text */}
      <p className="text-[10px] text-muted-foreground/50 px-2">
        {hasCategories
          ? selectedCategories.length === 1
            ? `Type an amount for ${selectedCategories[0]}, e.g. "200"`
            : `Type amounts separated by commas, e.g. "${selectedCategories.map((_, i) => (i + 1) * 100).join(', ')}"`
          : conversationState === 'IDLE'
          ? 'Try: "food=250, transport=350" or tap categories above'
          : conversationState === 'AWAITING_CONFIRMATION'
          ? 'Say "yes" to save, "edit" to change, or "cancel" to discard'
          : ''}
      </p>
    </div>
  );
}

'use client';

import { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SmartInputProps {
  onSend: (message: string) => void;
  isPending: boolean;
  conversationState: string;
  prefill?: string;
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

function getPlaceholder(state: string): string {
  switch (state) {
    case 'AWAITING_CONFIRMATION':
      return 'Type "yes" to save or "edit" to change...';
    case 'COLLECTING_MISSING_FIELDS':
      return 'Enter the missing info...';
    case 'AWAITING_CORRECTION_CHOICE':
      return 'Replace or add new?';
    default:
      return 'Type "lunch 200" or tap a category...';
  }
}

export function SmartInput({ onSend, isPending, conversationState, prefill }: SmartInputProps) {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = detectPreview(input);

  useEffect(() => {
    if (prefill) {
      setInput(prefill + ' ');
      inputRef.current?.focus();
    }
  }, [prefill]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isPending) return;
    onSend(trimmed);
    setInput('');
  };

  return (
    <div className="space-y-1.5">
      {/* Live preview */}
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
          placeholder={getPlaceholder(conversationState)}
          disabled={isPending}
          className="flex-1 bg-transparent border-0 outline-none text-sm placeholder:text-muted-foreground/60 disabled:opacity-50"
          aria-label="Expense message"
        />
        <Button
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full"
          onClick={handleSend}
          disabled={!input.trim() || isPending}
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
        {conversationState === 'IDLE'
          ? 'Try: "food=250, transport=350" or "spent 500 on groceries"'
          : conversationState === 'AWAITING_CONFIRMATION'
          ? 'Say "yes" to save, "edit" to change, or "cancel" to discard'
          : ''}
      </p>
    </div>
  );
}

'use client';

import { useRef, useEffect, useState } from 'react';
import { Bot, User, CheckCircle2, AlertCircle, BarChart3, Heart } from 'lucide-react';
import { ConfirmationCard } from './confirmation-card';
import { SummaryTable } from './summary-table';
import type { ChatMessage } from './smart-spend';

interface SmartChatProps {
  messages: ChatMessage[];
  onQuickReply: (text: string) => void;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
  isPending: boolean;
}

export function SmartChat({
  messages,
  onQuickReply,
  onConfirm,
  onEdit,
  onCancel,
  isPending,
}: SmartChatProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
  }, [messages]);

  return (
    <div
      className="flex-1 overflow-y-auto px-3 lg:px-6 py-4 space-y-3 scrollbar-thin"
      role="log"
      aria-live="polite"
      aria-label="Expense chat messages"
    >
      {messages.map((msg, i) => (
        <MessageBubble
          key={i}
          message={msg}
          onQuickReply={onQuickReply}
          onConfirm={onConfirm}
          onEdit={onEdit}
          onCancel={onCancel}
          isPending={isPending}
          isLatest={i === messages.length - 1}
        />
      ))}

      {/* Typing indicator */}
      {isPending && (
        <div className="flex items-start gap-2 animate-in fade-in-0 duration-200">
          <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0">
            <Bot className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="bg-muted rounded-2xl rounded-tl-none px-4 py-2.5">
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}

function MessageBubble({
  message,
  onQuickReply,
  onConfirm,
  onEdit,
  onCancel,
  isPending,
  isLatest,
}: {
  message: ChatMessage;
  onQuickReply: (text: string) => void;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
  isPending: boolean;
  isLatest: boolean;
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end animate-in slide-in-from-right-2 duration-200">
        <div className="flex items-start gap-2 max-w-[92%]">
          <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-none px-4 py-2.5">
            <p className="text-sm">{message.text}</p>
          </div>
          <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <User className="h-3.5 w-3.5 text-primary" />
          </div>
        </div>
      </div>
    );
  }

  // Assistant message
  const data = message.data;
  const isSaved = data?.type === 'saved';
  const isFarewell = data?.type === 'farewell';

  return (
    <div className={`flex items-start gap-2 ${isLatest ? 'animate-in slide-in-from-left-2 duration-300' : ''}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
        isSaved ? 'bg-success/20' : 'bg-muted'
      }`}>
        {isSaved ? (
          <SavedCheckmark />
        ) : data?.type === 'error' ? (
          <AlertCircle className="h-3.5 w-3.5 text-destructive" />
        ) : data?.type === 'summary' ? (
          <BarChart3 className="h-3.5 w-3.5 text-primary" />
        ) : isFarewell ? (
          <Heart className="h-3.5 w-3.5 text-pink-500" />
        ) : (
          <Bot className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </div>

      <div className="max-w-[92%] space-y-2">
        {/* Text reply — show short header for summary/saved (the table handles detail) */}
        {message.text && (
          <div className={`rounded-2xl rounded-tl-none px-4 py-2.5 ${
            isSaved
              ? 'bg-success/10 border border-success/20'
              : data?.type === 'error'
              ? 'bg-destructive/10 border border-destructive/20'
              : isFarewell
              ? 'bg-pink-50 dark:bg-pink-900/10 border border-pink-200 dark:border-pink-800'
              : 'bg-muted'
          }`}>
            <p className="text-sm whitespace-pre-wrap">
              {(data?.type === 'summary' || isSaved) && data?.entries && data.entries.length > 0
                ? getSummaryHeaderText(data.type, message.text)
                : renderText(message.text)}
            </p>
          </div>
        )}

        {/* Micro-tip (shown below saved messages) */}
        {message.microTip && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-800/30">
            <p className="text-[11px] text-amber-700 dark:text-amber-400 italic">{message.microTip}</p>
          </div>
        )}

        {/* Confirmation card */}
        {data?.type === 'confirmation' && data.entries && (
          <ConfirmationCard
            entries={data.entries.map(e => ({
              category: e.category,
              amount: e.amount,
              note: e.note,
            }))}
            date={data.date}
            total={data.total}
            onConfirm={onConfirm}
            onEdit={onEdit}
            onCancel={onCancel}
            isPending={isPending}
          />
        )}

        {/* Summary table */}
        {data?.type === 'summary' && data.entries && (
          <SummaryTable
            entries={data.entries.map(e => ({
              category: e.category,
              amount: e.amount,
              note: e.note,
              id: e.id,
            }))}
            date={data.date}
            total={data.total}
          />
        )}

        {/* Saved confirmation table */}
        {isSaved && data?.entries && data.entries.length > 0 && (
          <SummaryTable
            entries={data.entries.map(e => ({
              category: e.category,
              amount: e.amount,
              note: e.note,
              id: e.id,
            }))}
            date={data.date}
            total={data.total}
          />
        )}

        {/* Quick replies */}
        {data?.quickReplies && data.quickReplies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {data.quickReplies.map((reply) => (
              <button
                key={reply}
                onClick={() => onQuickReply(reply)}
                className="px-3 py-1 rounded-full text-xs font-medium border border-primary/20 text-primary hover:bg-primary/10 transition-colors"
                aria-label={`Quick reply: ${reply}`}
              >
                {reply}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Animated checkmark icon for saved state.
 */
function SavedCheckmark() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShow(true), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={`transition-all duration-500 ${show ? 'scale-100 opacity-100' : 'scale-0 opacity-0'}`}>
      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
    </div>
  );
}

function renderText(text: string): string {
  // Strip markdown bold markers for display
  return text.replace(/\*\*(.*?)\*\*/g, '$1');
}

/** Extract just the first line / header from a summary or saved text so the table does the heavy lifting */
function getSummaryHeaderText(type: string, text: string): string {
  if (type === 'saved') {
    // For saved messages, show the first line (e.g. "Saved! ...")
    const firstLine = text.split('\n')[0];
    return renderText(firstLine);
  }
  // For summary, show just the header line (e.g. "Expenses for **2026-02-08**:")
  const headerLine = text.split('\n')[0];
  return renderText(headerLine);
}

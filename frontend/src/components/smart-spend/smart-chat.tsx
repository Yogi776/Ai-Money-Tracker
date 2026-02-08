'use client';

import { useRef, useEffect } from 'react';
import { Bot, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { ConfirmationCard } from './confirmation-card';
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
      className="flex-1 overflow-y-auto px-3 py-4 space-y-3 scrollbar-thin"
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
        />
      ))}

      {/* Typing indicator */}
      {isPending && (
        <div className="flex items-start gap-2">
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
}: {
  message: ChatMessage;
  onQuickReply: (text: string) => void;
  onConfirm: () => void;
  onEdit: () => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="flex items-start gap-2 max-w-[85%]">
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

  return (
    <div className="flex items-start gap-2">
      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0">
        {data?.type === 'saved' ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-success" />
        ) : data?.type === 'error' ? (
          <AlertCircle className="h-3.5 w-3.5 text-destructive" />
        ) : (
          <Bot className="h-3.5 w-3.5 text-muted-foreground" />
        )}
      </div>

      <div className="max-w-[85%] space-y-2">
        {/* Text reply */}
        {message.text && (
          <div className={`rounded-2xl rounded-tl-none px-4 py-2.5 ${
            data?.type === 'saved'
              ? 'bg-success/10 border border-success/20'
              : data?.type === 'error'
              ? 'bg-destructive/10 border border-destructive/20'
              : 'bg-muted'
          }`}>
            <p className="text-sm whitespace-pre-wrap">{renderText(message.text)}</p>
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

function renderText(text: string): string {
  // Strip markdown bold markers for display
  return text.replace(/\*\*(.*?)\*\*/g, '$1');
}

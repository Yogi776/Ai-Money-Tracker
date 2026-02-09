'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ChatResponse } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Receipt,
  MessageSquare,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  data?: ChatResponse['data'];
  state?: ChatResponse['state'];
  timestamp: Date;
}

export function ExpenseChat() {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I can help you log expenses quickly. Try:\n- "lunch 200 and coffee 50"\n- "spent 500 on groceries"\n- "show today\'s expenses"',
      timestamp: new Date(),
      data: {
        type: 'question',
        quickReplies: ['Add expense', "Today's summary", 'Help'],
      },
    },
  ]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send message mutation
  const sendMutation = useMutation({
    mutationFn: (message: string) => api.sendChatMessage(message),
    onSuccess: (response) => {
      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        data: response.data,
        state: response.state,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMsg]);

      // If expenses were saved, invalidate transaction queries
      if (response.data?.type === 'saved') {
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['analytics'] });
      }
    },
    onError: () => {
      setMessages(prev => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          text: 'Sorry, something went wrong. Please try again.',
          timestamp: new Date(),
          data: { type: 'error' },
        },
      ]);
    },
  });

  // Reset mutation
  const resetMutation = useMutation({
    mutationFn: () => api.resetChat(),
    onSuccess: () => {
      setMessages([
        {
          id: `reset-${Date.now()}`,
          role: 'assistant',
          text: 'Conversation reset. How can I help you with expenses?',
          timestamp: new Date(),
          data: {
            type: 'question',
            quickReplies: ['Add expense', "Today's summary"],
          },
        },
      ]);
    },
  });

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || sendMutation.isPending) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');

    // Send to backend
    sendMutation.mutate(trimmed);
  };

  const handleQuickReply = (reply: string) => {
    setInput(reply);
    // Add user message
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: reply,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    sendMutation.mutate(reply);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full max-h-[calc(100vh-12rem)] border rounded-xl bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Receipt className="w-5 h-5 text-emerald-600" />
          <h3 className="font-semibold text-sm">Expense Tracker Chat</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => resetMutation.mutate()}
          disabled={resetMutation.isPending}
          title="Reset conversation"
        >
          <RotateCcw className="w-4 h-4" />
        </Button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                msg.role === 'user'
                  ? 'bg-emerald-600 text-white rounded-br-md'
                  : 'bg-muted rounded-bl-md'
              }`}
            >
              {/* Message text with markdown-like bold */}
              <div className="whitespace-pre-wrap leading-relaxed">
                {renderMessageText(msg.text)}
              </div>

              {/* Confirmation card */}
              {msg.data?.type === 'confirmation' && msg.data.entries && (
                <div className="mt-3 p-3 bg-background/50 rounded-lg border">
                  <div className="space-y-1.5">
                    {msg.data.entries.map((e, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <span>{e.category}</span>
                        <span className="font-medium">₹{e.amount.toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                    <div className="border-t pt-1.5 flex justify-between font-semibold text-xs">
                      <span>Total</span>
                      <span>₹{msg.data.total?.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Saved confirmation */}
              {msg.data?.type === 'saved' && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Saved successfully</span>
                </div>
              )}

              {/* Error */}
              {msg.data?.type === 'error' && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Error occurred</span>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {sendMutation.isPending && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-2.5 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          </div>
        )}

        {/* Quick replies */}
        {messages.length > 0 && messages[messages.length - 1].data?.quickReplies && !sendMutation.isPending && (
          <div className="flex flex-wrap gap-2">
            {messages[messages.length - 1].data!.quickReplies!.map((reply, i) => (
              <button
                key={i}
                onClick={() => handleQuickReply(reply)}
                className="px-3 py-1.5 text-xs font-medium rounded-full border bg-background hover:bg-muted transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t px-3 py-3">
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={'Type "lunch 200" or "show today\'s expenses"...'}
            disabled={sendMutation.isPending}
            className="text-sm"
          />
          <Button
            size="sm"
            onClick={handleSend}
            disabled={!input.trim() || sendMutation.isPending}
            className="bg-emerald-600 hover:bg-emerald-700 px-3"
          >
            {sendMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
          Try: "food=250, transport=350" or "spent 500 on snacks" or "yesterday&apos;s expenses"
        </p>
      </div>
    </div>
  );
}

/** Simple renderer that converts **bold** markers to styled spans */
function renderMessageText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <span key={i} className="font-semibold">
          {part.slice(2, -2)}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

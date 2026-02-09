'use client';

import { useState, useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ChatResponse } from '@/lib/api';
import { queryKeys } from '@/lib/query-keys';
import { RotateCcw, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SpendDashboard } from './spend-dashboard';
import { SmartChat } from './smart-chat';
import { SmartInput } from './smart-input';
import { CategoryChips } from './category-chips';

// ─── Types ──────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  data?: ChatResponse['data'];
  state?: ChatResponse['state'];
  microTip?: string | null;
}

// ─── Component ──────────────────────────────────────────────────

export function SmartSpend() {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationState, setConversationState] = useState<string>('IDLE');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [greetingLoaded, setGreetingLoaded] = useState(false);

  // ─── Fetch dynamic greeting ────────────────────────────────

  const { data: greetingData } = useQuery({
    queryKey: queryKeys.chat.greeting(),
    queryFn: () => api.getChatGreeting(),
    staleTime: 5 * 60 * 1000, // 5 min cache
    retry: 1,
  });

  // Set greeting as the first message once loaded
  useEffect(() => {
    if (greetingData && !greetingLoaded) {
      setMessages([
        {
          role: 'assistant',
          text: greetingData.greeting,
          data: {
            type: 'question',
            quickReplies: greetingData.quickReplies,
          },
          state: 'IDLE',
        },
      ]);
      setGreetingLoaded(true);
    }
  }, [greetingData, greetingLoaded]);

  // Fallback if greeting API fails or takes too long
  useEffect(() => {
    if (!greetingLoaded && messages.length === 0) {
      const timer = setTimeout(() => {
        if (!greetingLoaded) {
          setMessages([
            {
              role: 'assistant',
              text: 'Hey! I\'m your Smart Tracker assistant. Type an expense like "lunch 200" or tap a category to get started.',
              data: {
                type: 'question',
                quickReplies: ['Add expense', "Today's summary", 'Help'],
              },
              state: 'IDLE',
            },
          ]);
          setGreetingLoaded(true);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [greetingLoaded, messages.length]);

  // ─── Mutations ──────────────────────────────────────────────

  const sendMutation = useMutation({
    mutationFn: (message: string) => api.sendChatMessage(message),
    onSuccess: (response) => {
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        text: response.reply,
        data: response.data,
        state: response.state,
        microTip: response.microTip || response.data?.microTip,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setConversationState(response.state);

      // Refresh analytics and transactions when expenses are saved
      if (response.data?.type === 'saved') {
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
        queryClient.invalidateQueries({ queryKey: queryKeys.analytics.all });
        queryClient.invalidateQueries({ queryKey: queryKeys.chat.analytics() });
      }
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Something went wrong. Please try again.',
          data: { type: 'error' },
        },
      ]);
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => api.resetChat(),
    onSuccess: () => {
      // Refetch greeting for a fresh, dynamic message
      setGreetingLoaded(false);
      setMessages([]);
      queryClient.invalidateQueries({ queryKey: queryKeys.chat.greeting() });
      setConversationState('IDLE');
    },
  });

  // ─── Handlers ──────────────────────────────────────────────

  const handleSend = useCallback(
    (message: string) => {
      setMessages((prev) => [...prev, { role: 'user', text: message }]);
      setSelectedCategories([]);
      sendMutation.mutate(message);
    },
    [sendMutation]
  );

  const handleQuickReply = useCallback(
    (text: string) => {
      handleSend(text);
    },
    [handleSend]
  );

  const handleConfirm = useCallback(() => handleSend('yes'), [handleSend]);
  const handleEdit = useCallback(() => handleSend('edit'), [handleSend]);
  const handleCancel = useCallback(() => handleSend('cancel'), [handleSend]);

  const handleCategoryToggle = useCallback((category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  }, []);

  const handleClearCategories = useCallback(() => {
    setSelectedCategories([]);
  }, []);

  // ─── Render ────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full rounded-xl border bg-background shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 lg:px-6 py-2.5 border-b bg-card">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Zap className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Smart Tracker</h2>
            <p className="text-[10px] text-muted-foreground">AI-powered expense tracking</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => resetMutation.mutate()}
          disabled={resetMutation.isPending}
          aria-label="Reset conversation"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>

      {/* Analytics Dashboard */}
      <SpendDashboard />

      {/* Chat messages */}
      <SmartChat
        messages={messages}
        onQuickReply={handleQuickReply}
        onConfirm={handleConfirm}
        onEdit={handleEdit}
        onCancel={handleCancel}
        isPending={sendMutation.isPending}
      />

      {/* Bottom input area */}
      <div className="border-t bg-card/50 p-2 lg:p-4 space-y-2">
        <CategoryChips
          selected={selectedCategories}
          onToggle={handleCategoryToggle}
          onClear={handleClearCategories}
        />
        <SmartInput
          onSend={handleSend}
          isPending={sendMutation.isPending}
          conversationState={conversationState}
          selectedCategories={selectedCategories}
        />
      </div>
    </div>
  );
}

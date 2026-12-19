import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, ShieldCheck, Trash2, User } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { ChatMessageItem } from '../types';
import { Badge, Button, Card, PageHeader } from '../components/ui';

interface AssistantInfo {
  mode: string;
  external_configured: boolean;
  suggested_prompts: string[];
  disclaimer: string;
}

function renderSimpleMarkdown(text: string) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return <strong key={j}>{seg.slice(2, -2)}</strong>;
      }
      if (seg.startsWith('*') && seg.endsWith('*')) {
        return <em key={j}>{seg.slice(1, -1)}</em>;
      }
      return <span key={j}>{seg}</span>;
    });
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts}
      </p>
    );
  });
}

export function AssistantPage() {
  const [info, setInfo] = useState<AssistantInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void Promise.all([
      apiRequest<AssistantInfo>('/assistant/info').then(setInfo),
      apiRequest<ChatMessageItem[]>('/assistant/history').then(setMessages),
    ]);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput('');
    const optimistic: ChatMessageItem = {
      id: Date.now(),
      role: 'user',
      content: trimmed,
      provider: 'user',
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    try {
      const reply = await apiRequest<ChatMessageItem>('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed }),
      });
      setMessages((prev) => [...prev, reply]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: e instanceof Error ? `Error: ${e.message}` : 'Unable to reach assistant.',
          provider: 'error',
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    await apiRequest('/assistant/history', { method: 'DELETE' });
    setMessages([]);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Personal Health Assistant"
        subtitle="Answers grounded in your actual stored logs — never invents unrecorded data"
        action={
          <div className="flex items-center gap-2">
            {info && <Badge tone={info.external_configured ? 'green' : 'blue'}>{info.mode}</Badge>}
            {messages.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => void clearHistory()}>
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        }
      />

      {info && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{info.disclaimer}</p>
        </div>
      )}

      {/* Quick Prompt Chips */}
      {info && (
        <div className="flex flex-wrap gap-2">
          {info.suggested_prompts.map((p) => (
            <button
              key={p}
              onClick={() => void sendMessage(p)}
              disabled={sending}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-500 hover:text-emerald-600 dark:border-[#1f3028] dark:bg-[#101815] dark:text-emerald-100/80 dark:hover:border-emerald-500/60"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      <Card className="flex h-[520px] flex-col p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-500 dark:text-emerald-200/60">
              <div className="mb-3 rounded-2xl bg-emerald-500/10 p-4 text-emerald-500">
                <Bot className="h-8 w-8" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-emerald-50">
                Ask anything about your transformation data
              </p>
              <p className="mt-1 max-w-sm text-xs">
                Click any quick prompt above or type your own question below.
              </p>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm ${
                  m.role === 'user'
                    ? 'bg-emerald-500 text-slate-950 font-medium'
                    : 'bg-slate-100 text-slate-800 dark:bg-[#15201c] dark:text-emerald-50'
                }`}
              >
                {renderSimpleMarkdown(m.content)}
                {m.role === 'assistant' && (
                  <p className="mt-2 text-[10px] opacity-60">Source: {m.provider}</p>
                )}
              </div>
              {m.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-[#1a2923] dark:text-emerald-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {sending && (
            <p className="text-xs text-slate-500 dark:text-emerald-200/60">Analyzing your recorded data…</p>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-[#1f3028]"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about protein, missing nutrients, Indian dinner ideas, workouts, sleep..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
          />
          <Button type="submit" disabled={!input.trim() || sending}>
            <Send className="h-4 w-4" />
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}

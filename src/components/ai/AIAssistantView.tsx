import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { apiPost } from '../../lib/api';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sourceLabel?: string;
}

const PROMPTS = [
  'Analyze my current workload and ACWR status',
  'Review my active goals and suggest next focus',
  'Recommend a recovery protocol after high-RPE blocks',
];

export const AIAssistantView: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Ask about your workload trend, recovery balance, or active goals. Responses use your stored ATHLIX records.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setSending(true);
    try {
      const res = await apiPost<{ reply: string; source: string; label?: string }>('/api/ai/chat', {
        message: trimmed,
        conversationHistory: history.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply, sourceLabel: res.label },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to process query right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">AI insights</h1>
        <p className="mt-1 text-xs text-slate-400">
          Grounded in your logged sessions, workload ratios, and goals
        </p>
      </div>

      <div className="flex flex-col rounded-xl border border-slate-800/80 bg-[#0c1425] h-[calc(100vh-220px)] min-h-[460px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-emerald-600/20 text-emerald-100 border border-emerald-500/30'
                    : 'bg-slate-900/80 text-slate-200 border border-slate-800'
                }`}
              >
                {m.content}
              </div>
              {m.sourceLabel && (
                <span className="mt-1 px-1 text-[11px] text-slate-500">{m.sourceLabel}</span>
              )}
            </div>
          ))}
          {sending && (
            <div className="text-xs text-slate-500">Analyzing your performance records...</div>
          )}
        </div>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => sendMessage(p)}
                disabled={sending}
                className="rounded-lg border border-slate-700/80 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about load management, goals, or training..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

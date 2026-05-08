import { motion, AnimatePresence } from 'framer-motion';
import { Bot, X, Send, Sparkles, MessageSquare } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { askAIAssistant, isApiConfigured } from '../services/gemini';

interface Msg {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export default function AIChatAssistant() {
  const { chatOpen, setChatOpen, selectedTechnique, selectedSubTechnique } = useStore();
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'system',
      content: 'AI Threat Analyst online. Ask me anything about MITRE ATT&CK, KQL, threat hunting, detection engineering, or specific techniques.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const send = async () => {
    const q = input.trim();
    if (!q || loading) return;
    setMessages((m) => [...m, { role: 'user', content: q }]);
    setInput('');

    if (!isApiConfigured()) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content:
            '⚠️ Gemini AI is not configured. Set `VITE_GEMINI_API_KEY` in your `.env` file to enable live AI responses. Refer to `.env.example` for the format.',
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const ctx = selectedTechnique
        ? `Currently viewing technique: ${selectedTechnique.id} - ${selectedTechnique.name}${
            selectedSubTechnique ? ` / sub-technique ${selectedSubTechnique.id} - ${selectedSubTechnique.name}` : ''
          }`
        : undefined;
      const reply = await askAIAssistant(q, ctx);
      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Unknown error'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    'Generate KQL for ransomware detection',
    'Explain T1059.001 PowerShell abuse',
    'Hunt for impossible travel',
    'Detection ideas for DCSync attacks',
  ];

  return (
    <>
      {/* Floating button */}
      <motion.button
        onClick={() => setChatOpen(!chatOpen)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full glass border-2 border-cyan-400/60 flex items-center justify-center pulse-glow group"
        title="AI Threat Analyst"
        style={{ display: chatOpen ? 'none' : 'flex' }}
      >
        <Bot className="w-6 h-6 text-cyan-400 group-hover:text-cyan-300" />
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-slate-900 animate-pulse" />
      </motion.button>

      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, x: 30, y: 30 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, x: 30, y: 30 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="fixed bottom-6 right-6 z-40 w-[420px] h-[580px] glass rounded-lg flex flex-col overflow-hidden scan-lines"
            style={{ boxShadow: '0 0 40px rgba(0, 240, 255, 0.25)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-cyan-500/25 bg-slate-900/50">
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Sparkles className="w-5 h-5 text-cyan-400" />
                  <div className="absolute inset-0 blur-md bg-cyan-400 opacity-40 -z-10" />
                </div>
                <div>
                  <div className="font-orbitron text-xs font-bold tracking-widest text-cyan-300">
                    AI THREAT ANALYST
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${isApiConfigured() ? 'bg-green-400' : 'bg-orange-400'} animate-pulse`} />
                    <span className="font-mono text-[9px] text-slate-400">
                      {isApiConfigured() ? 'GEMINI ONLINE' : 'API NOT CONFIGURED'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setChatOpen(false)}
                className="p-1.5 rounded hover:bg-red-500/15"
              >
                <X className="w-4 h-4 text-slate-400 hover:text-red-400" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
              {messages.map((m, i) => <ChatMessage key={i} msg={m} />)}
              {loading && (
                <div className="flex items-center gap-2 text-slate-400 text-xs">
                  <div className="dot-loader"><span/><span/><span/></div>
                  <span className="font-orbitron tracking-wider">ANALYZING...</span>
                </div>
              )}

              {messages.length <= 1 && !loading && (
                <div className="space-y-1.5 mt-3">
                  <div className="font-orbitron text-[9px] tracking-[0.2em] text-slate-500 mb-1">
                    QUICK PROMPTS
                  </div>
                  {quickPrompts.map((p) => (
                    <button
                      key={p}
                      onClick={() => setInput(p)}
                      className="w-full text-left text-[11px] px-2.5 py-1.5 rounded bg-slate-900/40 border border-purple-500/20 hover:border-purple-400/50 hover:bg-purple-500/10 text-slate-300 transition-all"
                    >
                      <MessageSquare className="w-3 h-3 inline mr-1.5 text-purple-400" />
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-3 border-t border-cyan-500/25 bg-slate-900/40">
              <div className="flex items-end gap-2">
                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder="Ask about KQL, detections, attacks..."
                  className="flex-1 px-3 py-2 bg-slate-900/70 border border-cyan-500/30 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400 resize-none font-mono"
                  style={{ maxHeight: 80 }}
                />
                <button
                  onClick={send}
                  disabled={loading || !input.trim()}
                  className="btn-cyber !py-2 !px-3 disabled:opacity-30"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ChatMessage({ msg }: { msg: Msg }) {
  if (msg.role === 'system') {
    return (
      <div className="text-center">
        <div className="inline-block px-3 py-1.5 rounded glass border border-purple-500/30 text-[11px] text-purple-300 italic">
          {msg.content}
        </div>
      </div>
    );
  }
  const isUser = msg.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[88%] px-3 py-2 rounded text-xs leading-relaxed whitespace-pre-wrap ${
          isUser
            ? 'bg-cyan-500/15 border border-cyan-400/40 text-cyan-100'
            : 'bg-slate-900/60 border border-purple-500/30 text-slate-200'
        }`}
      >
        {renderRich(msg.content)}
      </div>
    </div>
  );
}

// Simple markdown-ish renderer for code blocks
function renderRich(text: string) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, i) => {
    if (part.startsWith('```')) {
      const code = part.replace(/^```\w*\n?/, '').replace(/```$/, '');
      return (
        <pre key={i} className="kql-code my-2 text-[11px]">
          {code}
        </pre>
      );
    }
    // Inline code with `...`
    const inlineParts = part.split(/(`[^`]+`)/g);
    return (
      <span key={i}>
        {inlineParts.map((ip, j) =>
          ip.startsWith('`') && ip.endsWith('`') ? (
            <code key={j} className="px-1 py-0.5 rounded bg-slate-800/80 text-cyan-300 font-mono text-[11px]">
              {ip.slice(1, -1)}
            </code>
          ) : (
            <span key={j}>{ip}</span>
          )
        )}
      </span>
    );
  });
}

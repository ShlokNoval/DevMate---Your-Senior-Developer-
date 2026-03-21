"use client";

import { useState, useRef, useEffect } from "react";
import { Bot, Send, X, MessageSquare } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface NodeItem { id: string; label: string }

interface GraphChatbotProps {
  nodes: NodeItem[];
}

export default function GraphChatbot({ nodes }: GraphChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{role: 'user'|'devmate', text: string}[]>([
    { role: 'devmate', text: "Hello! I can navigate the dependency graph for you. Ask me to find a specific module or file!" }
  ]);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userText = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setInput("");

    // Simulate AI thinking and searching
    setTimeout(() => {
      // Natural language parser: remove stopwords and punctuation
      const stopwords = ['where', 'show', 'find', 'what', 'navigate', 'take', 'the', 'is', 'are', 'my', 'module', 'file', 'logic', 'can', 'you', 'how', 'about', 'code'];
      const searchTerms = userText.toLowerCase()
        .replace(/[-_./\\]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 1 && !stopwords.includes(w));

      // Find exact match for ALL terms first
      let foundNode = nodes.find(n => {
        const nodeText = (n.label + ' ' + n.id).toLowerCase().replace(/[-_./\\]/g, ' ');
        return searchTerms.length > 0 && searchTerms.every(term => nodeText.includes(term));
      });

      // Best match fallback if exact term match fails
      if (!foundNode && searchTerms.length > 0) {
        let bestMatch: NodeItem | undefined = undefined;
        let maxMatches = 0;
        nodes.forEach(n => {
          const nodeText = (n.label + ' ' + n.id).toLowerCase().replace(/[-_./\\]/g, ' ');
          let matches = 0;
          searchTerms.forEach(term => {
            if (nodeText.includes(term)) matches++;
          });
          if (matches > maxMatches) {
            maxMatches = matches;
            bestMatch = n;
          }
        });
        if (maxMatches > 0) foundNode = bestMatch;
      }

      // Wildcard raw string fallback
      if (!foundNode) {
        const rawInput = userText.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (rawInput.length > 3) {
          foundNode = nodes.find(n => {
            const rawFn = n.label.toLowerCase().replace(/[^a-z0-9]/g, '');
            return rawFn.includes(rawInput) || rawInput.includes(rawFn);
          });
        }
      }

      if (foundNode) {
        setMessages(prev => [...prev, { 
          role: 'devmate', 
          text: `Found it. Panning camera to ${foundNode.label} and highlighting it...` 
        }]);
        window.dispatchEvent(new CustomEvent('devmate-focus-node', { detail: { nodeId: foundNode.id } }));
      } else {
        setMessages(prev => [...prev, { 
          role: 'devmate', 
          text: `I searched the dependency tree but couldn't find a direct match for that. Try asking for a specific file name or directory.` 
        }]);
      }
    }, 600);
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-red-600 border border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.4)] transition-all hover:bg-red-500 hover:scale-105 ${isOpen ? 'opacity-0 scale-50 pointer-events-none' : 'opacity-100 scale-100'}`}
      >
        <MessageSquare className="h-6 w-6 text-white" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-50 flex h-[480px] w-80 sm:w-96 flex-col rounded-2xl border border-red-500/20 bg-black/50 backdrop-blur-2xl shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-red-500/20 bg-red-950/20 p-4 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/20 border border-red-500/20">
                  <Bot className="h-4 w-4 text-red-500" />
                </div>
                <div>
                  <span className="text-sm font-bold text-white tracking-wide">Ask DevMate</span>
                  <p className="text-[10px] text-red-400">Graph Controller AI</p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)} 
                className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-red-500/20 scrollbar-track-transparent">
              {messages.map((m, i) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={i} 
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user' 
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' 
                      : 'bg-red-950/40 border border-red-500/20 text-red-50 backdrop-blur-md'
                  }`}>
                    {m.text}
                  </div>
                </motion.div>
              ))}
              <div ref={bottomRef} className="h-1" />
            </div>

            {/* Input */}
            <form onSubmit={handleSubmit} className="border-t border-red-500/20 bg-black/40 p-3 rounded-b-2xl">
              <div className="relative flex items-center">
                <input 
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Where is the database logic?"
                  className="w-full rounded-xl bg-red-950/30 border border-red-500/20 pl-4 pr-12 py-3 text-sm text-white placeholder-red-200/40 focus:outline-none focus:border-red-500/50 focus:bg-red-950/50 transition-colors"
                />
                <button 
                  type="submit" 
                  disabled={!input.trim()}
                  className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-all disabled:opacity-50 disabled:hover:bg-red-500/20 disabled:hover:text-red-400"
                >
                  <Send className="h-3.5 w-3.5 ml-0.5" />
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

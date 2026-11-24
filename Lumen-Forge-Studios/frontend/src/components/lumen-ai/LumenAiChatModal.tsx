import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  RotateCcw,
  Sparkles,
  ChevronDown,
  Loader2,
  FileCheck,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import LumenAiIcon from './LumenAiIcon';
import { useAuth } from '../../hooks/useAuth';
import { lumenAiChat, lumenAiSubmitEnquiry } from '../../api/endpoints';
import type { LumenAiChatMessage } from '../../types';

const QUICK_PROMPTS = [
  { label: '⚡ Explore our services', text: 'What services does Lumen Forge Studios offer for tournaments?' },
  { label: '🛡️ Tell me about Lumen Forge', text: 'Can you introduce Lumen Forge Studios and your production capabilities?' },
  { label: '🎮 I need an esports broadcast', text: 'I am planning an esports tournament and need broadcast production. How do we start?' },
  { label: '🎨 Graphics & motion design', text: 'What broadcast overlays and creative graphics packages do you produce?' },
  { label: '🏆 Upcoming TMS platform', text: 'Tell me about the Lumen Forge Tournament Management System and when it launches.' },
  { label: '📩 Start a project enquiry', text: 'I would like to get a quote and submit a project enquiry for my event.' },
];

export const LumenAiChatModal: React.FC = () => {
  const { user } = useAuth();
  const userDisplayName = user?.name || (user?.email ? user.email.split('@')[0] : '');

  const getMsgKey = (uid?: number | string | null) => (uid ? `lumen_ai_messages_u${uid}` : 'lumen_ai_messages_anon');
  const getConvKey = (uid?: number | string | null) => (uid ? `lumen_ai_conv_u${uid}` : 'lumen_ai_conv_anon');

  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(() => {
    const key = getConvKey(user?.id);
    return localStorage.getItem(key) || null;
  });

  const [messages, setMessages] = useState<LumenAiChatMessage[]>(() => {
    const key = getMsgKey(user?.id);
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Track previous authenticated user ID to automatically isolate and clear chat on switch/logout
  const prevUserIdRef = useRef<number | string | null | undefined>(user?.id);

  useEffect(() => {
    if (prevUserIdRef.current !== user?.id) {
      prevUserIdRef.current = user?.id;
      const key = getMsgKey(user?.id);
      const convKey = getConvKey(user?.id);
      const saved = localStorage.getItem(key);
      if (saved) {
        try {
          setMessages(JSON.parse(saved));
        } catch {
          setMessages([]);
        }
      } else {
        setMessages([]);
      }
      setConversationId(localStorage.getItem(convKey) || null);
      setEnquirySuccessMsg(null);
    }
  }, [user?.id]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  // Enquiry modal state inside chat
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({
    name: '',
    email: '',
    organization: '',
    service_required: 'Esports Broadcast Production',
    estimated_budget: '₹25,000 - ₹50,000',
    message: '',
  });
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enquirySuccessMsg, setEnquirySuccessMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setEnquiryForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    const msgKey = getMsgKey(user?.id);
    const convKey = getConvKey(user?.id);
    if (messages.length > 0) {
      localStorage.setItem(msgKey, JSON.stringify(messages));
    } else {
      localStorage.removeItem(msgKey);
    }
    if (conversationId) {
      localStorage.setItem(convKey, conversationId);
    } else {
      localStorage.removeItem(convKey);
    }
    scrollToBottom();
  }, [messages, conversationId, user?.id]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMessage: LumenAiChatMessage = {
      sender: 'user',
      text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const res = await lumenAiChat(text, conversationId || undefined, userDisplayName || undefined);
      if (res.conversation_id) {
        setConversationId(res.conversation_id);
      }

      const assistantMessage: LumenAiChatMessage = {
        sender: 'assistant',
        text: res.reply,
        created_at: new Date().toISOString(),
        sources: res.sources,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: unknown) {
      const fallbackError: LumenAiChatMessage = {
        sender: 'assistant',
        text: "I encountered a brief connection issue. Our studio team is always available directly at contact@lumenforge.studio, or you can try asking again.",
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, fallbackError]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetConversation = () => {
    if (confirm('Start a fresh conversation with Lumen AI?')) {
      const msgKey = getMsgKey(user?.id);
      const convKey = getConvKey(user?.id);
      localStorage.removeItem(msgKey);
      localStorage.removeItem(convKey);
      localStorage.removeItem('lumen_ai_messages');
      localStorage.removeItem('lumen_ai_conv_id');
      setMessages([]);
      setConversationId(null);
      setEnquirySuccessMsg(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleQuickEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryForm.name || !enquiryForm.email || !enquiryForm.message) return;
    setSubmittingEnquiry(true);
    setEnquirySuccessMsg(null);

    try {
      const res = await lumenAiSubmitEnquiry({
        ...enquiryForm,
        conversation_id: conversationId || undefined,
      });
      setEnquirySuccessMsg(res.message);
      // Append confirmation message into chat
      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: `✓ **Project Enquiry #${res.enquiry_id} Confirmed!**\n\nThank you, ${enquiryForm.name}. Our production team has received your event details and will review them within 1–2 business days.`,
          created_at: new Date().toISOString(),
        },
      ]);
      setShowEnquiryModal(false);
    } catch {
      alert('Failed to submit enquiry. Please check your connection or contact@lumenforge.studio directly.');
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  // Helper to format basic markdown (bold, links, bullet points)
  const renderFormattedText = (rawText: string) => {
    const lines = rawText.split('\n');
    return lines.map((line, idx) => {
      // Bullet list item
      if (line.startsWith('• ') || line.startsWith('- ')) {
        const itemContent = line.replace(/^[•\-]\s*/, '');
        return (
          <li key={idx} className="ml-4 list-disc text-[13px] text-[#E2E8F0] leading-relaxed my-1">
            <span dangerouslySetInnerHTML={{ __html: formatInline(itemContent) }} />
          </li>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h4 key={idx} className="text-sm font-bold text-[#A78BFA] mt-2 mb-1">
            {line.replace('### ', '')}
          </h4>
        );
      }
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }
      return (
        <p
          key={idx}
          className="text-[13px] text-[#E2E8F0] leading-relaxed my-1"
          dangerouslySetInnerHTML={{ __html: formatInline(line) }}
        />
      );
    });
  };

  const formatInline = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-white">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="text-[#C4B5FD]">$1</em>')
      .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-[#201D2C] text-[#C4B5FD] text-xs font-mono">$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-[#8B5CF6] hover:underline font-semibold">$1</a>');
  };

  return (
    <>
      {/* ─── Floating Assistant Launcher Button ─── */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3">
        {/* Tooltip */}
        {!isOpen && showTooltip && (
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#101016]/95 border border-[#8B5CF6]/40 text-xs font-semibold text-[#F5F4F8] shadow-[0_4px_20px_rgba(0,0,0,0.6)] animate-in fade-in duration-200">
            <Sparkles size={13} className="text-[#8B5CF6]" />
            <span>Ask Lumen AI</span>
          </div>
        )}

        <button
          onClick={() => setIsOpen(!isOpen)}
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          aria-label="Toggle Lumen AI Studio Assistant"
          className="group relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0A0A10] border border-[#8B5CF6]/50 hover:border-[#8B5CF6] transition-all duration-300 shadow-[0_0_25px_rgba(112,40,232,0.4)] hover:shadow-[0_0_35px_rgba(112,40,232,0.65)] hover:scale-105 active:scale-95"
        >
          {isOpen ? (
            <X size={24} className="text-[#CBD5E1] group-hover:text-white transition-colors" />
          ) : (
            <div className="relative flex items-center justify-center">
              <LumenAiIcon size={30} />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#22C55E] rounded-full border-2 border-[#0A0A10]" />
            </div>
          )}
        </button>
      </div>

      {/* ─── Conversational Window ─── */}
      {isOpen && (
        <div
          className="fixed bottom-24 right-4 sm:right-6 z-50 w-[420px] max-w-[calc(100vw-32px)] h-[620px] max-h-[calc(100vh-120px)] bg-[#0A0A10]/95 backdrop-blur-2xl border border-[#24212D] rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        >
          {/* Header */}
          <div className="p-4 px-5 border-b border-[#24212D] bg-[#0E0E16]/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <LumenAiIcon size={26} />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold font-syne text-sm text-white tracking-wide">
                    Lumen AI
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30">
                    Studio AI
                  </span>
                </div>
                <p className="text-[10px] text-[#96939F] tracking-wide">Lumen Forge Creative Representative</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={handleResetConversation}
                title="New conversation"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1A1A24] transition-colors"
              >
                <RotateCcw size={15} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1A1A24] transition-colors"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* Initial Greeting Card if no messages */}
            {messages.length === 0 && (
              <div className="space-y-4 animate-in fade-in duration-300">
                <div className="p-4 rounded-2xl bg-[#11111A] border border-[#24212D] space-y-2">
                  <div className="flex items-center gap-2">
                    <LumenAiIcon size={18} />
                    <span className="font-bold text-white text-xs font-syne">
                      {userDisplayName ? `Hello ${userDisplayName}, I'm Lumen AI.` : "Hello, I'm Lumen AI."}
                    </span>
                  </div>
                  <p className="text-[#96939F] text-xs leading-relaxed">
                    {userDisplayName
                      ? `Welcome to Lumen Forge Studios, ${userDisplayName}! Whether you're exploring our live esports broadcast services, custom overlays, or upcoming Tournament Management System, I'm here to assist you.`
                      : "Your assistant at Lumen Forge Studios. Whether you're exploring our live esports broadcast services, custom tournament graphics, motion VFX, or our upcoming Tournament Management System, I'm here to help."}
                  </p>
                </div>

                {/* Quick Prompts list */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#8B5CF6] uppercase tracking-wider block px-1">
                    Suggested topics:
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((p) => (
                      <button
                        key={p.label}
                        onClick={() => handleSendMessage(p.text)}
                        className="text-left px-3.5 py-2.5 rounded-xl bg-[#12121D] hover:bg-[#7028E8]/15 border border-[#24212D] hover:border-[#8B5CF6]/50 text-xs font-medium text-[#CBD5E1] hover:text-white transition-all flex items-center justify-between group"
                      >
                        <span>{p.label}</span>
                        <ArrowRight size={13} className="text-[#8B5CF6] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] p-3.5 rounded-2xl ${
                    msg.sender === 'user'
                      ? 'bg-[#181524] border border-[#8B5CF6]/40 text-white rounded-br-xs'
                      : 'bg-[#12121A] border border-[#24212D] text-[#E2E8F0] rounded-bl-xs shadow-md'
                  }`}
                >
                  {msg.sender === 'assistant' && (
                    <div className="flex items-center gap-1.5 mb-2 pb-1.5 border-b border-[#24212D]/60 text-[10px] text-[#A78BFA] font-semibold">
                      <LumenAiIcon size={13} glow={false} />
                      <span>Lumen Forge Studio Assistant</span>
                    </div>
                  )}

                  {renderFormattedText(msg.text)}

                  {/* Sources tag if grounded knowledge was retrieved */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#24212D]/60 flex items-center gap-1.5 text-[10px] text-[#64748B]">
                      <ShieldCheck size={12} className="text-[#22C55E]" />
                      <span>Grounded in verified studio knowledge</span>
                    </div>
                  )}
                </div>

                {/* Offer Enquiry CTA button if assistant recommends an enquiry */}
                {msg.sender === 'assistant' && (msg.text.toLowerCase().includes('enquiry') || msg.text.toLowerCase().includes('contact')) && (
                  <button
                    onClick={() => {
                      setEnquiryForm((prev) => ({
                        ...prev,
                        message: prev.message || 'Discussion via Lumen AI consultation',
                      }));
                      setShowEnquiryModal(true);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-[#C4B5FD] hover:bg-[#7028E8]/40 transition-colors"
                  >
                    <FileCheck size={12} />
                    <span>Submit Project Enquiry Now</span>
                  </button>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {loading && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-[#12121A] border border-[#24212D] w-24">
                <div className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-1.5 h-1.5 rounded-full bg-[#8B5CF6] animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Enquiry Slide-in Form */}
          {showEnquiryModal && (
            <div className="p-4 bg-[#0F0F18] border-t border-[#24212D] animate-in slide-in-from-bottom duration-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-white flex items-center gap-1.5 font-syne">
                  <FileCheck size={14} className="text-[#8B5CF6]" />
                  Direct Studio Project Enquiry
                </span>
                <button onClick={() => setShowEnquiryModal(false)} className="text-[#96939F] hover:text-white">
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handleQuickEnquirySubmit} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Your Name *"
                    required
                    value={enquiryForm.name}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, name: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  <input
                    type="email"
                    placeholder="Email Address *"
                    required
                    value={enquiryForm.email}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, email: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Org / Team Name"
                    value={enquiryForm.organization}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, organization: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white focus:outline-none focus:border-[#8B5CF6]"
                  />
                  <select
                    value={enquiryForm.service_required}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, service_required: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white focus:outline-none focus:border-[#8B5CF6]"
                  >
                    <option value="Esports Broadcast Production">Broadcast Production</option>
                    <option value="Custom Overlays & Branding">Overlays &amp; Branding</option>
                    <option value="Motion Graphics & VFX">Motion VFX &amp; Intros</option>
                    <option value="Tournament Operations">Tournament Operations</option>
                    <option value="Full Production Package">Full Production Package</option>
                  </select>
                </div>
                <textarea
                  placeholder="Project specifications, tournament dates, and deliverables *"
                  required
                  rows={2}
                  value={enquiryForm.message}
                  onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white focus:outline-none focus:border-[#8B5CF6] resize-none"
                />
                <button
                  type="submit"
                  disabled={submittingEnquiry}
                  className="w-full py-2 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white font-bold tracking-wider uppercase text-[11px] disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {submittingEnquiry ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Submitting...
                    </>
                  ) : (
                    <>
                      <Send size={12} /> Submit to Lumen Forge
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Footer Input Area */}
          <div className="p-3 bg-[#0E0E16] border-t border-[#24212D] space-y-1.5">
            <div className="relative flex items-center">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Lumen AI anything about our studio..."
                disabled={loading}
                className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-[#141420] border border-[#24212D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#8B5CF6] transition-colors"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={!input.trim() || loading}
                aria-label="Send message"
                className="absolute right-1.5 p-2 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white disabled:opacity-30 disabled:pointer-events-none hover:opacity-90 transition-opacity"
              >
                <Send size={13} />
              </button>
            </div>

            <div className="flex items-center justify-between px-1 text-[10px] text-[#64748B]">
              <span>Powered by Gemini &amp; Lumen Forge Knowledge Base</span>
              <button
                onClick={() => setShowEnquiryModal(!showEnquiryModal)}
                className="text-[#8B5CF6] hover:underline font-semibold"
              >
                {showEnquiryModal ? 'Hide Form' : 'Start Enquiry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default LumenAiChatModal;

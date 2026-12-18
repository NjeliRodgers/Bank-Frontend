import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, X, Send, Loader2, Headset } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.js';
import { SupportMessage } from '../types/index.js';
import { PaginationControls } from './PaginationControls.js';

const POLL_MS = 8000;
const MESSAGE_PAGE_SIZE = 25;

/** Chat between a signed-in customer and bank staff. Staff answer from Manager Portal > Support inbox. */
export const LiveChatWidget: React.FC = () => {
  const { user, isManager } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [messagePage, setMessagePage] = useState(1);
  const [messageTotal, setMessageTotal] = useState(0);
  const [hasLoadedMessages, setHasLoadedMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  const load = useCallback(async (page: number) => {
    const currentRequestId = ++requestId.current;
    const data = await api.getSupportMessages(page, MESSAGE_PAGE_SIZE);
    if (currentRequestId !== requestId.current) return;
    if (data.error) {
      setError(data.error);
      setHasLoadedMessages(true);
      return;
    }
    if (!Array.isArray(data.messages) || typeof data.total !== 'number') {
      setError('The bank server returned an invalid support-message response.');
      setHasLoadedMessages(true);
      return;
    }
    setError('');
    setMessages(data.messages);
    setMessageTotal(data.total);
    setHasLoadedMessages(true);
  }, []);

  // Load when opened, then keep checking for staff replies while the panel is open
  useEffect(() => {
    if (!isOpen || !user || isManager) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await load(messagePage);
      if (active) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      active = false;
      requestId.current += 1;
      clearTimeout(timer);
    };
  }, [isOpen, user, isManager, load, messagePage]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setMessagePage(1);
      setMessageTotal(0);
      setIsOpen(false);
    }
  }, [user]);

  // Staff use the inbox in the Manager Portal instead
  if (isManager) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text) return;
    setSending(true);
    setError('');
    const res = await api.sendSupportMessage(text);
    setSending(false);
    if (res.error) return setError(res.error);
    if (!res.userMessage?.id || typeof res.userMessage.message !== 'string' || !res.userMessage.timestamp) {
      return setError('The bank server returned an invalid support-message response.');
    }
    setInputText('');
    setMessagePage(1);
    await load(1);
  };

  return (
    <>
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[#A32A29] hover:bg-[#881337] text-white shadow-xl flex items-center justify-center"
        aria-label={isOpen ? 'Close support chat' : 'Open support chat'}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-6 z-40 w-[22rem] max-w-[calc(100vw-2rem)] h-[30rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-[#A32A29] text-white flex items-center gap-3">
            <Headset className="w-5 h-5" />
            <div>
              <div className="text-sm font-bold">Global Bank Support</div>
              <div className="text-[11px] text-rose-100">Messages are answered by our staff</div>
            </div>
          </div>

          {!user ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-xs text-slate-600 dark:text-slate-300">Sign in to message the bank’s support team.</p>
              <button
                onClick={() => {
                  setIsOpen(false);
                  navigate('/online-banking/login');
                }}
                className="px-4 py-2 rounded-xl bg-[#A32A29] text-white text-xs font-bold"
              >
                Sign in
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messageTotal > MESSAGE_PAGE_SIZE && (
                  <PaginationControls page={messagePage} pageSize={MESSAGE_PAGE_SIZE} total={messageTotal} onPageChange={setMessagePage} />
                )}
                {!hasLoadedMessages && (
                  <p className="text-xs text-slate-500 text-center pt-8">Loading messages…</p>
                )}
                {hasLoadedMessages && !error && messages.length === 0 && (
                  <p className="text-xs text-slate-500 text-center pt-8">
                    No messages yet. Write to us below and a member of staff will reply here.
                  </p>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs ${
                        m.sender === 'user'
                          ? 'bg-[#A32A29] text-white rounded-br-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {m.sender === 'agent' && m.agentName && (
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">{m.agentName}</div>
                      )}
                      <div className="whitespace-pre-wrap break-words">{m.message}</div>
                      <div className={`text-[9px] mt-1 ${m.sender === 'user' ? 'text-rose-200' : 'text-slate-400'}`}>
                        {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              {error && <div className="px-4 pb-1 text-[11px] text-red-600">{error}</div>}
              <form onSubmit={handleSend} className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type your message…"
                  maxLength={2000}
                  className="flex-1 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  className="w-9 h-9 rounded-xl bg-[#A32A29] text-white flex items-center justify-center disabled:opacity-50"
                  aria-label="Send"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
};

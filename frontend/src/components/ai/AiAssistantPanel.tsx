'use client';

import React, { useState, useRef } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, Check, X, Edit2, Sparkles } from 'lucide-react';
import { Button, Card, Input } from '@/components/ui/primitives';
import { useApp } from '@/components/providers/AppProvider';
import { apiFetch } from '@/services/api';

interface PendingConfirmation {
  id: string;
  action_type: 'add_machines' | 'create_rental' | 'process_return';
  title: string;
  summary_lines: { label: string; value: string }[];
  payload: Record<string, unknown>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  agentUsed?: string;
  providerUsed?: string;
  data?: unknown;
  confirmation?: PendingConfirmation;
  confirmedStatus?: 'confirmed' | 'cancelled';
}

const SAMPLE_PROMPTS = [
  'How many drilling machines are available?',
  'Innum ethana machine return aagala?',
  'Pudhusa 5 Bosch drill machine add pannu, daily rent 300 rupees',
  'இன்று எவ்வளவு வாடகை பணம் வந்தது?',
  'Kumar returned the drill today',
  'Show customers who have pending payments',
];

export function AiAssistantPanel({ fullPage = false }: { fullPage?: boolean }) {
  const { language, triggerRefresh } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        language === 'ta'
          ? 'வணக்கம்! நான் ToolMate உதவியாளர். இயந்திர இருப்பு, வாடகை, தாமதம் அல்லது வருமானம் பற்றி தமிழ், ஆங்கிலம் அல்லது Tanglish-ல் கேட்கலாம்.'
          : 'Vanakkam! I am ToolMate Assistant. Ask me in English, Tamil, or Tanglish about stock, rentals, overdue machines, or today’s collection.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [editingConfId, setEditingConfId] = useState<string | null>(null);
  const [editRate, setEditRate] = useState<number>(300);
  const [editQty, setEditQty] = useState<number>(1);
  const recognitionRef = useRef<unknown>(null);

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const handleVoiceToggle = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      alert('Voice recognition is not supported on this browser. Please type your command.');
      return;
    }

    if (listening && recognitionRef.current) {
      (recognitionRef.current as { stop: () => void }).stop();
      setListening(false);
      return;
    }

    const rec = new (SpeechRec as new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    })();

    rec.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      // Put transcript in editable input so user can review before submitting
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const data = await apiFetch<{
        reply?: string;
        error?: string;
        agent_used?: string;
        provider_used?: string;
        data?: unknown;
        confirmation?: PendingConfirmation;
      }>('/api/v1/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: query, language }),
      });
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || data.error || 'No response',
        agentUsed: data.agent_used,
        providerUsed: data.provider_used,
        data: data.data,
        confirmation: data.confirmation,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      speakText(assistantMsg.text);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'assistant', text: 'Failed to reach ToolMate Assistant.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (msg: ChatMessage) => {
    if (!msg.confirmation) return;
    const payload = { ...msg.confirmation.payload };
    if (editingConfId === msg.confirmation.id && msg.confirmation.action_type === 'add_machines') {
      payload.quantity = editQty;
      payload.daily_rate_rupees = editRate;
    }

    const result = await apiFetch<{ message?: string; error?: string }>('/api/v1/assistant/confirm', {
      method: 'POST',
      body: JSON.stringify({
        action_type: msg.confirmation.action_type,
        payload,
      }),
    });

    setMessages((prev) =>
      prev
        .map((m) =>
          m.id === msg.id ? { ...m, confirmedStatus: 'confirmed' as const } : m
        )
        .concat({
          id: `res-${Date.now()}`,
          role: 'assistant' as const,
          text: result.message || result.error || 'Action completed.',
        })
    );
    setEditingConfId(null);
    triggerRefresh();
  };

  const handleCancel = (msg: ChatMessage) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, confirmedStatus: 'cancelled' as const } : m
      )
    );
    setEditingConfId(null);
  };

  return (
    <div className={`flex flex-col ${fullPage ? 'h-[calc(100vh-11rem)]' : 'h-full'}`}>
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold">ToolMate Assistant</h2>
            <p className="text-xs text-slate-500">English • தமிழ் • Tanglish</p>
          </div>
        </div>
        <button
          onClick={() => setTtsEnabled(!ttsEnabled)}
          title="Toggle spoken responses"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {ttsEnabled ? <Volume2 className="h-4 w-4 text-teal-600" /> : <VolumeX className="h-4 w-4" />}
        </button>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-100 px-4 py-2 dark:border-slate-800">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => sendMessage(p)}
            className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm ${
                m.role === 'user'
                  ? 'bg-[#0F2942] text-white dark:bg-teal-600'
                  : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
              }`}
            >
              {m.agentUsed && (
                <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400">
                  <span>{m.agentUsed}</span>
                  {m.providerUsed && <span className="text-slate-400">• {m.providerUsed}</span>}
                </div>
              )}
              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>

              {/* Structured Data Table / List */}
              {Array.isArray(m.data) && m.data.length > 0 && (
                <div className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2 dark:border-slate-800">
                  {(m.data as Record<string, unknown>[]).slice(0, 10).map((row, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-800/70"
                    >
                      {Object.entries(row)
                        .filter(([k]) => k !== 'id')
                        .map(([k, v]) => (
                          <span key={k} className="mr-3 inline-block">
                            <span className="font-semibold text-slate-500">{k.replace(/_/g, ' ')}:</span>{' '}
                            <span>{Array.isArray(v) ? v.join(', ') : String(v)}</span>
                          </span>
                        ))}
                    </div>
                  ))}
                </div>
              )}

              {/* Mandatory Confirmation Card */}
              {m.confirmation && (
                <Card className="mt-3 border-teal-200 bg-teal-50/50 p-3 dark:border-teal-900 dark:bg-teal-950/30">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    {m.confirmation.title}
                  </p>
                  <div className="space-y-1 text-xs">
                    {m.confirmation.summary_lines.map((line) => (
                      <div key={line.label} className="flex justify-between gap-4">
                        <span className="text-slate-500">{line.label}:</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {line.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  {editingConfId === m.confirmation.id &&
                    m.confirmation.action_type === 'add_machines' && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-medium text-slate-500">Quantity</label>
                          <Input
                            type="number"
                            min={1}
                            value={editQty}
                            onChange={(e) => setEditQty(Number(e.target.value))}
                            className="h-9 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-500">Daily Rate (₹)</label>
                          <Input
                            type="number"
                            min={0}
                            value={editRate}
                            onChange={(e) => setEditRate(Number(e.target.value))}
                            className="h-9 text-xs"
                          />
                        </div>
                      </div>
                    )}

                  {!m.confirmedStatus ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => handleConfirm(m)}>
                        <Check className="h-3.5 w-3.5" /> Confirm
                      </Button>
                      {m.confirmation.action_type === 'add_machines' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingConfId(m.confirmation!.id);
                            setEditQty(Number(m.confirmation!.payload.quantity || 1));
                            setEditRate(Number(m.confirmation!.payload.daily_rate_rupees || 300));
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" /> Edit
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => handleCancel(m)}>
                        <X className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs font-semibold capitalize text-teal-700 dark:text-teal-400">
                      Status: {m.confirmedStatus}
                    </p>
                  )}
                </Card>
              )}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-400">Thinking...</div>}
      </div>

      {/* Input + Large Voice Microphone */}
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-label="Voice input"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all ${
              listening
                ? 'animate-pulse bg-red-600 text-white shadow-lg shadow-red-500/30'
                : 'bg-teal-600 text-white hover:bg-teal-700'
            }`}
          >
            {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendMessage();
            }}
            placeholder={
              listening
                ? 'Listening... speak now'
                : 'Type or speak in English, தமிழ், Tanglish...'
            }
            className="h-12"
          />
          <Button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="h-12 px-4"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

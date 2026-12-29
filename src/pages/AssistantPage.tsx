import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, CheckCircle2, Loader2, Send, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import type {
  BudgetCalculationResult,
  ChatAction,
  ChatMessage,
  Destination,
  GeneratedItinerary,
  TripPlanInput,
} from '../types/travel';
import { formatInr } from '../utils/budget';

interface AssistantPageProps {
  activeDestination: Destination;
  tripInput: TripPlanInput;
  budgetCalc: BudgetCalculationResult;
  itinerary: GeneratedItinerary | null;
  onApplyAction?: (action: ChatAction) => void;
}

const STARTER_PROMPTS = [
  'Add Jogini Waterfall on day 2',
  'Reduce my budget to ₹12000 per person',
  'Switch stay to Budget hotel',
  'Which trek package offers the best balance of cost and inclusions?',
  'Compare Hampta Pass and Kedarkantha for a first-time trekker.',
];

export function AssistantPage({
  activeDestination,
  tripInput,
  budgetCalc,
  itinerary,
  onApplyAction,
}: AssistantPageProps) {
  const modeLabel =
    tripInput.mode === 'destination'
      ? 'Sightseeing only'
      : tripInput.mode === 'trek'
        ? 'Trek only'
        : 'Sightseeing + Trek';

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello! I'm your grounded travel assistant for AI Data Travel Planner. I currently have context for ${activeDestination.baseTown} / ${activeDestination.name} (${modeLabel}, ${tripInput.startingCity} departure, ${tripInput.travellers} travellers, ${formatInr(tripInput.totalBudgetInr)} budget). Ask me about packages, attractions, budget tweaks, alternatives, or itinerary changes.`,
      timestamp: new Date().toISOString(),
      groundingNote: `Grounded with ${activeDestination.baseTown} & ${activeDestination.name} sample catalogue data`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const historyPayload = messages
        .filter((m) => !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const response = await api.sendChatMessage({
        message: query,
        history: historyPayload,
        activeContext: {
          destinationId: activeDestination.id,
          hubId: tripInput.hubId,
          mode: tripInput.mode,
          startingCity: tripInput.startingCity,
          travellers: tripInput.travellers,
          totalBudgetInr: tripInput.totalBudgetInr,
          estimatedCostInr: budgetCalc.totalGroupCostInr,
          itinerarySummary: itinerary?.overview,
          itineraryDaysCount: itinerary?.days.length || 0,
        },
      });

      if (response.action && onApplyAction) {
        onApplyAction(response.action);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: response.reply,
          timestamp: new Date().toISOString(),
          groundingNote: response.groundingNote,
          appliedAction: response.action ?? undefined,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Could not reach the AI Travel Assistant. Please try again.',
          timestamp: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
            AI travel assistant
          </h1>
          <p className="text-sm text-[#5C6560]">
            Conversational Gemini assistant grounded in our sample trekking catalogue and your
            active budget calculation.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setMessages([
              {
                id: `welcome-${Date.now()}`,
                role: 'assistant',
                text: `Chat cleared. Ready to help with ${activeDestination.baseTown}, ${activeDestination.name} (${modeLabel}), or any destination hub and trek in our catalogue.`,
                timestamp: new Date().toISOString(),
                groundingNote: `Grounded with ${activeDestination.baseTown} & ${activeDestination.name} sample catalogue data`,
              },
            ])
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#5C6560] hover:text-[#1C211E] self-start sm:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear chat</span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chat Thread */}
        <section className="lg:col-span-8 bg-white border border-[#E5E3DC] rounded-xl flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#14362B] text-white'
                      : msg.isError
                        ? 'bg-[#FDF0ED] border border-[#F2C7BD] text-[#992F17]'
                        : 'bg-[#F5F4EF] text-[#1C211E]'
                  }`}
                >
                  {msg.isError && (
                    <span className="inline-flex items-center gap-1 font-semibold mr-1.5">
                      <AlertCircle className="w-3.5 h-3.5" />
                    </span>
                  )}
                  {msg.text}
                  {msg.appliedAction && (
                    <div className="mt-2.5 pt-2 border-t border-[#DEDCD5] flex items-start gap-2 text-xs text-[#14362B] font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#14362B]" />
                      <span>Applied to trip: {msg.appliedAction.summary}</span>
                    </div>
                  )}
                </div>
                <div className="mt-1 px-1 text-[11px] text-[#76807A] flex items-center gap-2">
                  <span>{msg.role === 'user' ? 'You' : 'Assistant'}</span>
                  {msg.groundingNote && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{msg.groundingNote}</span>
                    </>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#5C6560] px-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#14362B]" />
                <span>Consulting destination & budget data...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-[#ECEAE3] p-4 flex gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${activeDestination.name}, packages, or budget tweaks...`}
              className="flex-1 h-11 px-3.5 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="h-11 px-5 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </section>

        {/* Grounded Context Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C211E]">
              <Bot className="w-4 h-4 text-[#14362B]" />
              <span>Active trip context</span>
            </div>
            <dl className="text-xs space-y-2 border-t border-[#ECEAE3] pt-3">
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Planning mode</dt>
                <dd className="font-medium text-[#1C211E]">{modeLabel}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Destination</dt>
                <dd className="font-medium text-[#1C211E]">{activeDestination.name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Route</dt>
                <dd className="font-medium text-[#1C211E]">
                  {tripInput.startingCity} → {activeDestination.baseTown}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Travellers</dt>
                <dd className="font-mono text-[#1C211E] tabular-nums">{tripInput.travellers}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Budget</dt>
                <dd className="font-mono text-[#1C211E] tabular-nums">
                  {formatInr(tripInput.totalBudgetInr)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5C6560]">Current estimate</dt>
                <dd className="font-mono font-semibold text-[#14362B] tabular-nums">
                  {formatInr(budgetCalc.totalGroupCostInr)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#1C211E]">Suggested prompts</h2>
            <div className="flex flex-col gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  disabled={sending}
                  className="text-left text-xs text-[#3F4843] p-2.5 rounded-lg border border-[#ECEAE3] hover:border-[#14362B] hover:bg-[#FAF9F6] transition-colors disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

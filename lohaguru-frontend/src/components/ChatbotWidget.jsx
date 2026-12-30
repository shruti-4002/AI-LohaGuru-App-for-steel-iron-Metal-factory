import React, { useEffect, useRef, useState } from "react";
import { Bot, RotateCw, Send, Trash2, X } from "lucide-react";
import { apiJson } from "../api";
import Logo from "./Logo";

const WELCOME_CHIPS = [
  "Today's summary",
  "Which heats need addition?",
  "How to fix the latest failed heat?",
  "Weekly energy trend?",
];

function renderBoldAndText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderAssistantContent(text) {
  if (!text) return null;
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        const isBullet =
          line.startsWith("- ") || line.startsWith("* ") || line.startsWith("• ");
        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="mt-1.5 h-1 w-1 rounded-full bg-slate-500 shrink-0" />
              <span>{renderBoldAndText(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderBoldAndText(rawLine)}</p>;
      })}
    </div>
  );
}

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState("");

  const threadEndRef = useRef(null);

  useEffect(() => {
    if (open) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, open]);

  useEffect(() => {
    const handleOpenEvent = () => setOpen(true);
    window.addEventListener("open-lohaguru-chat", handleOpenEvent);
    return () => window.removeEventListener("open-lohaguru-chat", handleOpenEvent);
  }, []);

  const sendMessage = async (textToSend) => {
    const cleaned = (textToSend || "").trim();
    if (!cleaned || sending) return;

    setLastFailedPrompt("");
    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      content: cleaned,
    };

    const historyPayload = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await apiJson("/api/copilot/chat/", {
        method: "POST",
        body: {
          message: cleaned,
          history: historyPayload,
        },
      });

      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: res.reply || "No response received.",
        source: res.source,
        quick_actions: Array.isArray(res.quick_actions) ? res.quick_actions : [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setLastFailedPrompt(cleaned);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "error",
          content: err.message || "Could not reach LohaGuru AI.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {/* Floating Panel */}
      {open && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[80vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
          {/* Dark Navy Header */}
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="scale-90 origin-left">
                <Logo light size="sm" />
              </div>
              <div className="min-w-0 border-l border-slate-700 pl-2.5">
                <p className="text-xs font-bold leading-tight">LohaGuru AI</p>
                <p className="text-[11px] text-slate-300 truncate">
                  Connected to live foundry data
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setLastFailedPrompt("");
                  }}
                  title="Clear chat"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close LohaGuru AI"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl rounded-tl-none bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                    Hi! I can check today&apos;s shift summary, inspect any Heat ID (like{" "}
                    <span className="font-mono font-semibold">HT-112</span>), or explain how
                    to fix flagged heats.
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pl-10">
                  {WELCOME_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => sendMessage(chip)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl rounded-br-none bg-blue-600 px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-xs">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                if (msg.role === "error") {
                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div className="max-w-[85%] rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 space-y-2">
                        <p>{msg.content}</p>
                        {lastFailedPrompt && (
                          <button
                            type="button"
                            onClick={() => sendMessage(lastFailedPrompt)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <RotateCw className="h-3 w-3" />
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex flex-col items-start gap-1.5">
                    <div className="max-w-[88%] rounded-2xl rounded-tl-none bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800">
                      {renderAssistantContent(msg.content)}
                      {msg.source && (
                        <span
                          className={`mt-2 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            msg.source === "gemini"
                              ? "border-blue-200 bg-blue-50 text-blue-700"
                              : "border-slate-200 bg-white text-slate-500"
                          }`}
                        >
                          {msg.source === "gemini" ? "Live Gemini" : "DB Fallback"}
                        </span>
                      )}
                    </div>

                    {msg.quick_actions && msg.quick_actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {msg.quick_actions.map((qa, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => sendMessage(qa.prompt || qa.label)}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700 transition cursor-pointer"
                          >
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-none bg-slate-100 px-4 py-3 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-slate-50 px-3 pt-2.5 pb-2"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about heats, grades, or energy..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-slate-400">
              Grounded in your factory&apos;s database records
            </p>
          </form>
        </div>
      )}

      {/* Animated Floating Robot Launcher */}
      <div className="flex items-center justify-end gap-3">
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-200 ring-1 ring-blue-100 bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-lg hover:border-blue-400 hover:text-blue-700 transition cursor-pointer"
          >
            Ask LohaGuru AI
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title="Ask LohaGuru AI"
          aria-label="Ask LohaGuru AI"
          className={`group relative inline-flex h-20 w-20 items-center justify-center rounded-full border-2 border-white ring-2 ring-blue-500/80 bg-slate-900 text-white shadow-2xl hover:bg-blue-600 transition cursor-pointer ${
            open ? "" : "animate-float-bob"
          }`}
        >
          {!open && (
            <span className="pointer-events-none absolute inset-0 rounded-full bg-blue-500/30 animate-ping" />
          )}
          {open ? (
            <X className="relative z-10 h-7 w-7" />
          ) : (
            <img
              src="/ai-chatbot.png"
              alt="Ask LohaGuru AI"
              className="relative z-10 h-16 w-16 rounded-full object-contain bg-white p-0.5"
            />
          )}
          <span className="absolute top-1 right-1 z-20 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" />
        </button>
      </div>
    </div>
  );
}

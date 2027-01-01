import { Fragment, useState, useRef, useEffect } from "react";
import { sendAiMessage } from "../api/ai";
import "./AiChatDrawer.css";

const STORAGE_KEY = "billing_ai_chat_history_v1";
const INITIAL_MESSAGES = [
  {
    role: "assistant",
    content:
      "Hi! I can help summarize your billing totals, unpaid balances, and upcoming renewals.",
  },
];

const QUICK_PROMPTS = [
  "Billing Summary",
  "Unpaid Accounts",
  "Upcoming renewals",
];

function loadSavedMessages() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_MESSAGES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_MESSAGES;
    const valid = parsed.filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    );
    return valid.length > 0 ? valid : INITIAL_MESSAGES;
  } catch {
    return INITIAL_MESSAGES;
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
}

function renderInlineFormatting(text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function ChatMarkdown({ content }) {
  const lines = content.split("\n");
  return (
    <div className="ai-md">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="ai-md-gap" />;

        const bulletMatch = trimmed.match(/^[-•*]\s*(.+)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="ai-md-item">
              <span className="ai-md-marker">•</span>
              <span className="ai-md-body">
                {renderInlineFormatting(bulletMatch[1])}
              </span>
            </div>
          );
        }

        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={i} className="ai-md-item">
              <span className="ai-md-marker">{numberedMatch[1]}</span>
              <span className="ai-md-body">
                {renderInlineFormatting(numberedMatch[2])}
              </span>
            </div>
          );
        }

        return (
          <p key={i} className="ai-md-p">
            {renderInlineFormatting(line)}
          </p>
        );
      })}
    </div>
  );
}

export default function AiChatDrawer() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(loadSavedMessages);
  const [loading, setLoading] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [error, setError] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);

  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (!loading) {
      setSlowHint(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSlowHint(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, loading, slowHint]);

  function handleClearChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setSlowHint(false);
    setError("");
    setCopiedIdx(null);
    setMessages(INITIAL_MESSAGES);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  function handleCancelRequest() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setSlowHint(false);
    setError("Request cancelled.");
  }

  async function handleCopyReply(text, idx) {
    try {
      await copyText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => {
        setCopiedIdx((curr) => (curr === idx ? null : curr));
      }, 1500);
    } catch {
      setError("Could not copy reply.");
    }
  }

  async function handleSend(text) {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    const controller = new AbortController();
    abortRef.current = controller;

    const userMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMessage];

    setMessages(nextHistory);
    setInput("");
    setError("");
    setLoading(true);
    setSlowHint(false);

    try {
      const reply = await sendAiMessage(trimmed, nextHistory, {
        signal: controller.signal,
      });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: reply || "No response received." },
      ]);
    } catch (err) {
      if (err?.name === "AbortError") {
        return;
      }
      if (err.status !== 401) {
        setError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
        setSlowHint(false);
      }
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    handleSend();
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ai-fab"
        >
          AI Assistant
        </button>
      )}

      {open && (
        <div
          className="ai-backdrop"
          onClick={() => setOpen(false)}
        />
      )}

      <aside className={`ai-drawer ${open ? "open" : ""}`}>
        <div className="ai-drawer-header">
          <div>
            <h2 className="ai-drawer-title">AI Billing Assistant</h2>
            <p className="ai-drawer-subtitle">
              Uses pre-aggregated billing summaries
            </p>
          </div>
          <div className="ai-header-actions">
            <button
              type="button"
              onClick={handleClearChat}
              className="ai-icon-btn"
              aria-label="Clear chat history"
              title="Clear chat"
            >
              ↺
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ai-close-btn"
              aria-label="Close AI Assistant"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="ai-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`ai-msg-row ${msg.role}`}>
              <div className={`ai-msg-bubble ${msg.role}`}>
                {msg.role === "assistant" ? (
                  <>
                    <ChatMarkdown content={msg.content} />
                    {idx > 0 && (
                      <div className="ai-msg-actions">
                        <button
                          type="button"
                          onClick={() => handleCopyReply(msg.content, idx)}
                          className="ai-copy-btn"
                        >
                          {copiedIdx === idx ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="ai-msg-row assistant">
              <div className="ai-msg-bubble assistant loading">
                <div>
                  {slowHint ? "Waking up server..." : "Thinking..."}
                </div>
                <button
                  type="button"
                  onClick={handleCancelRequest}
                  className="ai-cancel-btn"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {error && <div className="ai-error">{error}</div>}

          <div ref={bottomRef} />
        </div>

        <div className="ai-prompts">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => handleSend(prompt)}
              className="ai-prompt-chip"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="ai-input-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your billing..."
            disabled={loading}
            enterKeyHint="send"
            autoComplete="off"
            className="ai-input"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="ai-send-btn"
          >
            Send
          </button>
        </form>
      </aside>
    </>
  );
}
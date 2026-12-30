import { Fragment, useState, useRef, useEffect } from "react";
import { sendAiMessage } from "../api/ai";
import "./AiChatDrawer.css";

const QUICK_PROMPTS = [
  "Give me a quick billing summary",
  "Which accounts have unpaid balances?",
  "What renewals are coming up soon?",
];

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
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I can help summarize your billing totals, unpaid balances, and upcoming renewals.",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, loading]);

  async function handleSend(text) {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    const userMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMessage];

    setMessages(nextHistory);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const reply = await sendAiMessage(trimmed, nextHistory);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: reply || "No response received." },
      ]);
    } catch (err) {
      if (err.status !== 401) {
        setError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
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
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="ai-close-btn"
            aria-label="Close AI Assistant"
          >
            ✕
          </button>
        </div>

        <div className="ai-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`ai-msg-row ${msg.role}`}>
              <div className={`ai-msg-bubble ${msg.role}`}>
                {msg.role === "assistant" ? (
                  <ChatMarkdown content={msg.content} />
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="ai-msg-row assistant">
              <div className="ai-msg-bubble assistant loading">
                Thinking...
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

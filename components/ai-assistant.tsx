"use client";

import type { FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

interface AssistantMessage {
  role: "student" | "assistant";
  text: string;
}

interface AiAssistantProps {
  children: ReactNode;
  className: string;
  lessonId?: string;
  language?: string;
}

export default function AiAssistant({
  children,
  className,
  lessonId,
  language = "en",
}: AiAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  async function sendQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedQuestion = question.trim();
    if (!submittedQuestion || isSending) return;

    setMessages((current) => [...current, { role: "student", text: submittedQuestion }]);
    setQuestion("");
    setErrorMessage("");
    setIsSending(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: submittedQuestion, lessonId, language }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "The assistant could not respond.");
      }
      if (typeof result.answer !== "string") {
        throw new Error("The assistant returned an invalid response.");
      }
      setMessages((current) => [...current, { role: "assistant", text: result.answer }]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "The assistant could not respond.");
    } finally {
      setIsSending(false);
    }
  }

  return (
    <>
      <button
        className={className}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="ai-assistant-panel"
      >
        {children}
      </button>
      {isOpen && (
        <section
          className="ai-assistant-panel"
          id="ai-assistant-panel"
          role="dialog"
          aria-labelledby="ai-assistant-title"
        >
          <header className="ai-assistant-header">
            <div>
              <p className="learning-eyebrow">POWER OF FOUR AI</p>
              <h2 id="ai-assistant-title">AI Assistant</h2>
            </div>
            <button type="button" className="ai-assistant-close" onClick={() => setIsOpen(false)} aria-label="Close AI Assistant">
              ×
            </button>
          </header>
          <p className="ai-assistant-privacy">
            Ask a learning question. Your question and, when available, published lesson content are sent securely to the AI provider to create an answer.
          </p>
          <div className="ai-assistant-messages" aria-live="polite">
            {messages.length === 0 && (
              <p className="ai-assistant-empty">
                {lessonId ? "I can help explain this lesson. What would you like to understand?" : "Ask a beginner-friendly question about your learning."}
              </p>
            )}
            {messages.map((message, index) => (
              <p className={`ai-assistant-message is-${message.role}`} key={`${message.role}-${index}`}>
                {message.text}
              </p>
            ))}
            {isSending && <p className="ai-assistant-waiting" role="status">Thinking…</p>}
          </div>
          {errorMessage && <p className="learning-error" role="alert">{errorMessage}</p>}
          <form className="ai-assistant-form" onSubmit={(event) => void sendQuestion(event)}>
            <label htmlFor="ai-assistant-question">Your question</label>
            <textarea
              id="ai-assistant-question"
              ref={inputRef}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={1200}
              rows={3}
              placeholder="What would you like help understanding?"
              required
            />
            <button className="learning-primary-button" type="submit" disabled={isSending || !question.trim()}>
              {isSending ? "Sending…" : "Send question"}
            </button>
          </form>
        </section>
      )}
    </>
  );
}

import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { FormattedText } from '../../../components/common/FormattedText';
import { Loader } from '../../../components/common/Loader';
import { useAuth } from '../../auth';
import { useAiAssistant } from '../hooks/useAiAssistant';

export function AiAssistantPage() {
  const { hasRole } = useAuth();
  const isLeader = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  const { status, messages, loading, asking, ask, clearChat } = useAiAssistant();

  const [question, setQuestion] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  const suggestedPrompts = isLeader
    ? [
        'Summarize our upcoming calendar events, pending leaves, and open helpdesk tickets.',
        'What standard fee heads do we charge?',
        'Which books are currently available in our school library?',
      ]
    : [
        'What are our upcoming holidays and exams?',
        'Summarize my fee dues, attendance rate, and Term 1 marks.',
        'What homework or notices apply to me right now?',
      ];

  async function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    const q = question;
    setQuestion('');
    await ask(q);
  }

  if (loading) {
    return <Loader message="Loading AI Assistant..." />;
  }

  return (
    <>
      {status && !status.geminiConfigured && (
        <div className="alert alert-warning d-flex align-items-start gap-2 mb-4" role="alert">
          <i className="bi bi-exclamation-triangle-fill fs-5" />
          <div>
            <strong>GEMINI_API_KEY is not configured yet.</strong> Add <code>GEMINI_API_KEY=your_key</code> to{' '}
            <code>.env</code> and recreate the <code>backend</code> container to enable Gemini responses.
          </div>
        </div>
      )}

      <Card
        title={
          <>
            <i className="bi bi-stars text-primary me-2" />
            VidyaSetu AI Assistant
          </>
        }
        actions={
          <div className="d-flex flex-wrap align-items-center gap-2">
            {status && (
              <Badge tone={status.geminiConfigured ? 'green' : 'amber'}>
                {status.chatModel} · Live Tools
              </Badge>
            )}
            {messages.length > 0 && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={clearChat}>
                Clear Chat
              </button>
            )}
          </div>
        }
      >
        <div className="mb-3 d-flex flex-wrap gap-2">
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="btn btn-sm btn-outline-primary"
              disabled={asking}
              onClick={() => void ask(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>

        {messages.length === 0 ? (
          <div className="border rounded p-4 text-center text-muted bg-light-subtle mb-3">
            <i className="bi bi-robot fs-3 d-block mb-2 text-primary" />
            Ask anything about your school notices, calendar events, library catalog, timetable, marks, attendance, or
            fee dues.
          </div>
        ) : (
          <div className="d-flex flex-column gap-3 mb-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3 rounded border ${
                  msg.role === 'user' ? 'bg-primary-subtle border-primary-subtle' : 'bg-light-subtle'
                }`}
              >
                <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                  <div className="small fw-semibold">
                    <i className={`bi ${msg.role === 'user' ? 'bi-person-fill' : 'bi-stars text-primary'} me-1`} />
                    {msg.role === 'user' ? 'You' : 'VidyaSetu AI'}
                  </div>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      onClick={() => void handleCopyMessage(msg.id, msg.text)}
                    >
                      <i className={`bi ${copiedId === msg.id ? 'bi-check2' : 'bi-clipboard'} me-1`} />
                      {copiedId === msg.id ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                {msg.role === 'assistant' ? (
                  <FormattedText text={msg.text} className="small text-break" />
                ) : (
                  <div className="small text-break">{msg.text}</div>
                )}
              </div>
            ))}
            {asking && (
              <div className="p-3 rounded border bg-light-subtle small text-muted d-flex align-items-center gap-2">
                <span className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
                Generating answer from live portal data...
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleAskSubmit} className="input-group">
          <input
            type="text"
            className="form-control"
            placeholder="Ask a question about school notices, schedule, fees, marks, homework, or books..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={asking}
            required
          />
          <Button type="submit" variant="primary" disabled={asking}>
            {asking ? 'Thinking...' : 'Ask Gemini'}
          </Button>
        </form>
      </Card>
    </>
  );
}

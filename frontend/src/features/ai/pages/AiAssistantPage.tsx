import { useState, type FormEvent } from 'react';
import { Badge } from '../../../components/common/Badge';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { FormattedText } from '../../../components/common/FormattedText';
import { Input } from '../../../components/common/Input';
import { Loader } from '../../../components/common/Loader';
import { useWorkspace } from '../../../store/workspaceStore';
import { useAuth } from '../../auth';
import { useAiAssistant } from '../hooks/useAiAssistant';

export function AiAssistantPage() {
  const { hasRole } = useAuth();
  const { notifyError } = useWorkspace();
  const isLeader = hasRole('SCHOOL_ADMIN') || hasRole('PRINCIPAL');

  const {
    knowledge,
    messages,
    loadingKnowledge,
    asking,
    ask,
    clearChat,
    addKnowledgeDoc,
    deleteKnowledgeDoc,
    reindex,
  } = useAiAssistant();

  const [activeTab, setActiveTab] = useState<'CHAT' | 'KNOWLEDGE'>('CHAT');
  const [question, setQuestion] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [reindexing, setReindexing] = useState(false);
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

  async function handleAddDoc(e: FormEvent) {
    e.preventDefault();
    try {
      await addKnowledgeDoc(docTitle, docContent);
      setDocTitle('');
      setDocContent('');
    } catch (err) {
      notifyError(err);
    }
  }

  async function handleReindex(forceAll: boolean) {
    setReindexing(true);
    try {
      await reindex(forceAll);
    } catch (err) {
      notifyError(err);
    } finally {
      setReindexing(false);
    }
  }

  if (loadingKnowledge) {
    return <Loader message="Loading AI Assistant & Knowledge Base..." />;
  }

  return (
    <>
      {knowledge && !knowledge.geminiConfigured && (
        <div className="alert alert-warning d-flex align-items-start gap-2 mb-4" role="alert">
          <i className="bi bi-exclamation-triangle-fill fs-5" />
          <div>
            <strong>GEMINI_API_KEY is not configured yet.</strong> Add <code>GEMINI_API_KEY=your_key</code> to{' '}
            <code>.env</code> and recreate the <code>backend</code> container to enable Gemini responses &amp; vector
            embeddings. All RAG knowledge chunks are already synced and ready.
          </div>
        </div>
      )}

      <Card
        title={
          <>
            <i className="bi bi-stars text-primary me-2" />
            VidyaSetu AI Assistant (Gemini + pgvector RAG)
          </>
        }
        actions={
          <div className="d-flex flex-wrap align-items-center gap-2">
            {knowledge && (
              <Badge tone={knowledge.geminiConfigured ? 'green' : 'amber'}>
                {knowledge.chatModel} · {knowledge.embeddedChunks}/{knowledge.totalChunks} vectors
              </Badge>
            )}
            {messages.length > 0 && activeTab === 'CHAT' && (
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={clearChat}>
                Clear Chat
              </button>
            )}
          </div>
        }
      >
        {isLeader && (
          <ul className="nav nav-pills mb-3">
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeTab === 'CHAT' ? 'active' : ''}`}
                onClick={() => setActiveTab('CHAT')}
              >
                <i className="bi bi-chat-dots me-1" />
                Ask Assistant
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${activeTab === 'KNOWLEDGE' ? 'active' : ''}`}
                onClick={() => setActiveTab('KNOWLEDGE')}
              >
                <i className="bi bi-database-fill me-1" />
                Knowledge Base ({knowledge?.totalChunks ?? 0})
              </button>
            </li>
          </ul>
        )}

        {activeTab === 'CHAT' ? (
          <>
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
                Ask anything about your school notices, calendar events, library catalog, timetable, marks, attendance,
                or fee dues.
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
                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {msg.toolsUsed.map((tool, i) => (
                          <Badge key={`${tool}-${i}`} tone="blue">
                            Live Tool: {tool}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mt-2">
                        {msg.sources.map((src, i) => (
                          <Badge key={`${src.title}-${i}`} tone="default">
                            RAG [{src.sourceType}]: {src.title}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {asking && (
                  <div className="p-3 rounded border bg-light-subtle small text-muted d-flex align-items-center gap-2">
                    <span className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
                    Generating answer from school knowledge base &amp; live portal data...
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleAskSubmit} className="input-group">
              <input
                type="text"
                className="form-control"
                placeholder="Ask a question about school rules, schedule, fees, marks, or books..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={asking}
                required
              />
              <Button type="submit" variant="primary" disabled={asking}>
                {asking ? 'Thinking...' : 'Ask Gemini'}
              </Button>
            </form>
          </>
        ) : (
          <>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="small text-muted">
                Notices, calendar events, library books, assignments, and fee heads auto-sync here. Add custom
                handbook policies or FAQs below.
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  disabled={reindexing || !knowledge?.geminiConfigured}
                  onClick={() => void handleReindex(false)}
                >
                  <i className="bi bi-arrow-repeat me-1" />
                  {reindexing ? 'Embedding...' : 'Embed Pending Vectors'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={reindexing || !knowledge?.geminiConfigured}
                  onClick={() => void handleReindex(true)}
                >
                  Re-embed All
                </button>
              </div>
            </div>

            <form onSubmit={handleAddDoc} className="border rounded p-3 mb-4 bg-light-subtle">
              <div className="row g-2">
                <div className="col-md-4">
                  <Input
                    label="Policy / FAQ Title"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. School Bus Timing & Uniform Policy"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <Input
                    label="Document Content"
                    value={docContent}
                    onChange={(e) => setDocContent(e.target.value)}
                    placeholder="Details indexed for RAG answers..."
                    required
                  />
                </div>
                <div className="col-md-2 d-flex align-items-end">
                  <Button type="submit" variant="primary" className="w-100">
                    Add Doc
                  </Button>
                </div>
              </div>
            </form>

            <div className="table-responsive">
              <table className="table table-sm table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Type</th>
                    <th>Title</th>
                    <th>Vector Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(knowledge?.chunks ?? []).map((chunk) => (
                    <tr key={chunk.id}>
                      <td>
                        <Badge tone="blue">{chunk.sourceType}</Badge>
                      </td>
                      <td>
                        <div className="fw-medium">{chunk.title}</div>
                        <div className="small text-muted">{chunk.content}</div>
                      </td>
                      <td>
                        <Badge tone={chunk.embedded ? 'green' : 'amber'}>
                          {chunk.embedded ? 'Embedded (768d)' : 'Keyword Ready'}
                        </Badge>
                      </td>
                      <td>
                        {chunk.sourceType === 'CUSTOM_DOC' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => void deleteKnowledgeDoc(chunk.id, chunk.title).catch(notifyError)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

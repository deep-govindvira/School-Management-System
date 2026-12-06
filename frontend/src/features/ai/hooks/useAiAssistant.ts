import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { aiService } from '../services/aiService';
import type { ChatTurn, KnowledgeOverview, SourceCitation } from '../types';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: SourceCitation[];
  toolsUsed?: string[];
}

export function useAiAssistant() {
  const { notify, notifyError } = useWorkspace();
  const [knowledge, setKnowledge] = useState<KnowledgeOverview | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [loadingKnowledge, setLoadingKnowledge] = useState(true);
  const [asking, setAsking] = useState(false);

  const loadKnowledge = useCallback(async () => {
    setLoadingKnowledge(true);
    try {
      const data = await aiService.getKnowledgeOverview();
      setKnowledge(data);
    } finally {
      setLoadingKnowledge(false);
    }
  }, []);

  useEffect(() => {
    void loadKnowledge().catch(notifyError);
  }, [loadKnowledge, notifyError]);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed) return;
    const history: ChatTurn[] = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    const userMsg: AiChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setAsking(true);
    try {
      const res = await aiService.ask(trimmed, history);
      const assistantMsg: AiChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.answer,
        sources: res.sources,
        toolsUsed: res.toolsUsed,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      notifyError(err);
    } finally {
      setAsking(false);
    }
  };

  const addKnowledgeDoc = async (title: string, content: string) => {
    await aiService.addKnowledgeDoc(title, content);
    notify('success', `Indexed document '${title}' into school knowledge base`);
    await loadKnowledge();
  };

  const deleteKnowledgeDoc = async (id: string, title: string) => {
    await aiService.deleteKnowledgeDoc(id);
    notify('success', `Removed '${title}' from knowledge base`);
    await loadKnowledge();
  };

  const reindex = async (forceAll = false) => {
    const res = await aiService.reindexKnowledge(forceAll);
    notify('success', `Synced ${res.newlyEmbedded} vector embedding(s) (${res.embeddedChunks}/${res.totalChunks} ready)`);
    await loadKnowledge();
  };

  return {
    knowledge,
    messages,
    loadingKnowledge,
    asking,
    ask,
    clearChat: () => setMessages([]),
    addKnowledgeDoc,
    deleteKnowledgeDoc,
    reindex,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { aiService } from '../services/aiService';
import type { AiStatusResponse, ChatTurn } from '../types';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export function useAiAssistant() {
  const { notifyError } = useWorkspace();
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await aiService.getStatus();
      setStatus(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus().catch(notifyError);
  }, [loadStatus, notifyError]);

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
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      notifyError(err);
    } finally {
      setAsking(false);
    }
  };

  return {
    status,
    messages,
    loading,
    asking,
    ask,
    clearChat: () => setMessages([]),
  };
}

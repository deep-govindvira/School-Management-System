export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface SourceCitation {
  sourceType: string;
  title: string;
  content: string;
  score: number;
}

export interface AskAiResponse {
  answer: string;
  sources: SourceCitation[];
  toolsUsed: string[];
}

export interface KnowledgeChunkSummary {
  id: string;
  sourceType: string;
  title: string;
  content: string;
  embedded: boolean;
  updatedAt: string;
}

export interface KnowledgeOverview {
  geminiConfigured: boolean;
  chatModel: string;
  embedModel: string;
  totalChunks: number;
  embeddedChunks: number;
  chunks: KnowledgeChunkSummary[];
}

export interface ReindexResult {
  totalChunks: number;
  newlyEmbedded: number;
  embeddedChunks: number;
}

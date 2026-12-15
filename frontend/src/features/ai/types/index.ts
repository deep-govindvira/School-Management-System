export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AskAiResponse {
  answer: string;
}

export interface AiStatusResponse {
  geminiConfigured: boolean;
  chatModel: string;
}

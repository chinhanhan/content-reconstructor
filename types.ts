export enum MessageRole {
  USER = 'user',
  MODEL = 'model'
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  paraphrase?: string; // The "AI Paraphraser" version for user messages
  timestamp: number;
}

export interface ReviewCard {
  id: string;
  originalSentence: string;
  targetPhrase: string;
  contextDescription: string;
  sourceTopic: string;
  lastReviewDate?: number;
  strength: number; // 0 to 5, fading mechanics
}

export interface GraphNode {
  id: string;
  group: number;
  val: number; // Size based on frequency
  label: string;
  health: number; // 0.0 to 1.0 (1.0 = Fresh, 0.0 = Decayed/Forgotten)
}

export interface GraphLink {
  source: string;
  target: string;
  value: number; // Strength of connection
}

export interface KnowledgeGraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export enum AppView {
  CHAT = 'CHAT',
  REVIEW = 'REVIEW',
  MAP = 'MAP'
}

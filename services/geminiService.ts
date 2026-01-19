import { GoogleGenAI, Type } from "@google/genai";
import { ReviewCard, GraphNode, GraphLink } from "../types";

// --- Initialization ---

const getAI = () => {
  // Access the key from the environment variable as per standard practice
  const key = process.env.API_KEY;
  
  if (!key) {
    // We throw a specific error that the UI can catch and display instructionally
    throw new Error("API Key is missing. Please add API_KEY to your Vercel Environment Variables.");
  }
  return new GoogleGenAI({ apiKey: key });
};

// --- 1. Live Chat ---

export const chatWithGemini = async (
  history: { role: string; text: string }[], 
  newMessage: string
): Promise<string> => {
  try {
    const ai = getAI();
    
    // Convert our simplified message format to the SDK's expected format
    const formattedHistory = history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    }));

    // Initialize chat with system instruction for persona
    const chat = ai.chats.create({
      model: 'gemini-3-flash-preview',
      history: formattedHistory,
      config: {
        systemInstruction: "You are a 'Context Re-constructor' tutor. Your goal is to help the user learn English through conversation. Keep your responses concise, natural, and encouraging. Occasionally introduce slightly advanced vocabulary (i+1 input) suitable for the context.",
      }
    });

    const response = await chat.sendMessage({ message: newMessage });
    return response.text || "I'm thinking...";
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    throw new Error(error.message || "Failed to connect to AI.");
  }
};

// --- 2. Paraphraser (One-shot) ---

export const paraphraseInput = async (text: string): Promise<string | undefined> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Rewrite the following user input to sound more like a native speaker (idiomatic, natural flow). If the input is already perfect or very simple, return 'null'. If you rewrite it, return ONLY the rewritten sentence. Input: "${text}"`
    });
    
    const result = response.text?.trim();
    if (!result || result === 'null' || result.toLowerCase() === text.trim().toLowerCase()) {
        return undefined;
    }
    return result;
  } catch (e) {
    // Paraphrasing is non-critical, so we fail silently
    return undefined;
  }
};

// --- 3. Analysis & Generation (JSON Mode) ---

export const generateReviewCards = async (conversationLog: string) => {
  const ai = getAI();
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze this conversation log and extract 5-7 distinct learning moments. These can be grammar corrections, better vocabulary choices, or idiomatic phrases used during the chat.
    
    Conversation Log:
    ${conversationLog}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reviewItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sentence: { 
                    type: Type.STRING, 
                    description: "The full sentence containing the key phrase." 
                },
                targetPhrase: { 
                    type: Type.STRING, 
                    description: "The specific word or phrase to be blanked out (cloze)." 
                },
                context: { 
                    type: Type.STRING, 
                    description: "A very brief hint (2-5 words) describing when to use this." 
                },
                topic: { 
                    type: Type.STRING, 
                    description: "Broad category (e.g. Travel, Business, Grammar)." 
                }
              },
              required: ["sentence", "targetPhrase", "context", "topic"]
            }
          },
          topics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "A list of 3-5 major topics discussed in this session."
          }
        }
      }
    }
  });

  const data = JSON.parse(response.text || "{}");
  
  // Map JSON result to App Types
  const cards = (data.reviewItems || []).map((item: any) => ({
    originalSentence: item.sentence,
    targetPhrase: item.targetPhrase,
    contextDescription: item.context,
    sourceTopic: item.topic
  }));

  const nodes: GraphNode[] = (data.topics || []).map((t: string) => ({
    id: t,
    group: 1,
    val: 5,
    label: t,
    health: 1.0 // New nodes are fresh
  }));

  return { cards, graphUpdate: { nodes, links: [] } };
};

// Stub for prompt export since we removed it
export const getSystemPrompt = () => ""; 
export const parseImportData = () => ({ cards: [], graphUpdate: { nodes: [], links: [] } });

import React, { useState, useEffect, useRef } from 'react';
import { AppView, ChatMessage, GraphLink, GraphNode, MessageRole, ReviewCard } from './types';
import { chatWithGemini, generateReviewCards, paraphraseInput } from './services/geminiService';
import { MessageSquare, BrainCircuit, Network, Send, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import MindMap from './components/MindMap';
import ReviewSession from './components/ReviewSession';

// --- Helper Components ---

const ChatBubble: React.FC<{ message: ChatMessage }> = ({ message }) => {
  const isUser = message.role === MessageRole.USER;
  const [showParaphrase, setShowParaphrase] = useState(false);

  // Check if this is an error message to style it differently
  const isError = message.text.startsWith('⚠️');

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-6 group animate-in slide-in-from-bottom-2`}>
      <div className={`max-w-[85%] lg:max-w-[70%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`px-6 py-4 rounded-2xl text-base leading-relaxed shadow-sm flex items-center gap-3 relative ${
          isUser 
            ? 'bg-slate-900 text-white rounded-tr-none' 
            : isError
              ? 'bg-red-50 border border-red-200 text-red-800 rounded-tl-none'
              : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
        }`}>
          <span className="whitespace-pre-wrap">{message.text}</span>
          
          {/* Paraphrase Toggle */}
          {isUser && message.paraphrase && (
              <button 
                onClick={() => setShowParaphrase(!showParaphrase)}
                className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                    showParaphrase ? 'bg-white text-blue-600 rotate-45' : 'bg-slate-800 text-slate-400 hover:text-yellow-400 hover:bg-slate-700'
                }`}
                title="See how a native speaker would say this"
              >
                 <Sparkles size={12} />
              </button>
          )}
        </div>
        
        {/* Paraphraser Widget */}
        {isUser && message.paraphrase && showParaphrase && (
          <div className="mt-2 mr-2 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-3 max-w-md animate-in fade-in slide-in-from-top-2 duration-300 shadow-sm">
            <div className="flex items-center gap-2 mb-1 text-blue-600">
               <Sparkles size={14} />
               <span className="text-xs font-bold uppercase tracking-wider">Better Way (i+1)</span>
            </div>
            <p className="text-slate-700 text-sm font-serif italic">"{message.paraphrase}"</p>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  // State
  const [view, setView] = useState<AppView>(AppView.CHAT);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: MessageRole.MODEL,
      text: "Hello! I'm ready to help you reconstruct your English context. What should we talk about today?",
      timestamp: Date.now()
    }
  ]);
  
  // Data
  const [reviewCards, setReviewCards] = useState<ReviewCard[]>([]);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [links, setLinks] = useState<GraphLink[]>([]);
  
  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, view]);

  // --- Handlers ---

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input;
    setInput('');
    const newMessageId = Date.now().toString();

    // 1. Optimistic UI Update
    const userMsg: ChatMessage = {
      id: newMessageId,
      role: MessageRole.USER,
      text: userText,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // 2. Paraphrase in background
      paraphraseInput(userText).then(betterVer => {
        if (betterVer) {
          setMessages(current => current.map(m => 
            m.id === newMessageId ? { ...m, paraphrase: betterVer } : m
          ));
        }
      });

      // 3. Get AI Response
      // We exclude the very last message from history as it's the new one we send separately
      const history = messages.map(m => ({
        role: m.role,
        text: m.text
      }));

      const responseText = await chatWithGemini(history, userText);

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.MODEL,
        text: responseText,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, aiMsg]);

    } catch (error: any) {
      console.error("Chat error", error);
      
      const helpText = `⚠️ <b>Missing "Battery" (API Key)</b>

1. Go to <b>Google AI Studio</b> and click "Get API Key".
2. Copy the key (starts with AIza...).
3. Go to <b>Vercel > Settings > Environment Variables</b>.
4. Add Name: <code>API_KEY</code>
5. Add Value: (Paste your key)
6. Redeploy the app.`;

      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: MessageRole.MODEL,
        text: error.message.includes("API Key") ? helpText : `⚠️ Error: ${error.message}`,
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndSession = async () => {
    if (messages.length < 3) return;
    setIsLoading(true);
    
    try {
        const conversationLog = messages.map(m => `${m.role}: ${m.text}`).join('\n');
        const result = await generateReviewCards(conversationLog);
        
        // Add unique IDs
        const newCards: ReviewCard[] = result.cards.map((c, i) => ({
            ...c,
            id: `card-${Date.now()}-${i}`,
            strength: 5,
            lastReviewDate: Date.now()
        }));

        setReviewCards(prev => [...prev, ...newCards]);

        // Process Graph Nodes
        const mergedNodes = [...nodes];
        // Decay logic
        mergedNodes.forEach(n => { n.health = Math.max(0.1, n.health - 0.1); });

        const newNodes = result.graphUpdate.nodes.filter(n => !nodes.find(existing => existing.id === n.id));
        setNodes([...mergedNodes, ...newNodes]);
        
        // Link logic
        const newLinks: GraphLink[] = [];
        if (mergedNodes.length > 0 && newNodes.length > 0) {
            newLinks.push({ source: mergedNodes[0].id, target: newNodes[0].id, value: 1 });
        }
        for(let i=0; i<newNodes.length - 1; i++) {
            newLinks.push({ source: newNodes[i].id, target: newNodes[i+1].id, value: 1 });
        }
        setLinks(prev => [...prev, ...newLinks]);

        setView(AppView.REVIEW);

    } catch (e: any) {
        console.error("Analysis failed", e);
        // Show alert but also add message to chat for clarity
        setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: MessageRole.MODEL,
            text: `⚠️ Analysis Failed: ${e.message}. \nDid you set the API_KEY in Vercel?`,
            timestamp: Date.now()
        }]);
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      
      {/* Sidebar Navigation */}
      <aside className="w-20 lg:w-64 flex-shrink-0 bg-white border-r border-slate-200 flex flex-col items-center lg:items-stretch py-8 z-20">
        <div className="mb-12 flex justify-center lg:justify-start lg:px-6">
           <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-900/20">
             C
           </div>
           <span className="hidden lg:block ml-3 text-lg font-serif font-bold pt-1">Context Re.</span>
        </div>

        <nav className="flex-1 w-full space-y-4 px-2 lg:px-4">
          <button 
            onClick={() => setView(AppView.CHAT)}
            className={`w-full flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl transition-all duration-200 ${view === AppView.CHAT ? 'bg-slate-100 text-blue-600 font-medium ring-1 ring-slate-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
          >
            <MessageSquare size={20} />
            <span className="hidden lg:block">Live Chat</span>
          </button>
          
          <button 
             onClick={() => setView(AppView.REVIEW)}
             className={`w-full flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl transition-all duration-200 ${view === AppView.REVIEW ? 'bg-slate-100 text-blue-600 font-medium ring-1 ring-slate-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
          >
            <div className="relative">
                <BrainCircuit size={20} />
                {reviewCards.length > 0 && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>}
            </div>
            <span className="hidden lg:block">Reconstruction</span>
          </button>

          <button 
             onClick={() => setView(AppView.MAP)}
             className={`w-full flex items-center justify-center lg:justify-start gap-3 p-3 rounded-xl transition-all duration-200 ${view === AppView.MAP ? 'bg-slate-100 text-blue-600 font-medium ring-1 ring-slate-200' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
          >
            <Network size={20} />
            <span className="hidden lg:block">Knowledge Map</span>
          </button>
        </nav>

        <div className="mt-auto px-4 py-6 hidden lg:block">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs text-slate-500 leading-relaxed">
                <p className="font-semibold text-slate-700 mb-1">Gestalt Theory</p>
                Your brain learns best when it has to work to complete the pattern.
            </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 h-full overflow-hidden relative">
        
        {/* Chat View */}
        {view === AppView.CHAT && (
            <div className="h-full flex flex-col max-w-4xl mx-auto">
                {/* Header */}
                <header className="px-6 py-4 flex justify-between items-center border-b border-slate-100 bg-white/50 backdrop-blur-md sticky top-0 z-10">
                    <div>
                        <h1 className="text-xl font-serif font-bold text-slate-800">Conversation</h1>
                        <p className="text-xs text-slate-400">Gemini 3 Flash • Active</p>
                    </div>
                    {messages.length > 2 && (
                        <button 
                            onClick={handleEndSession}
                            disabled={isLoading}
                            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 transition-all shadow-md shadow-slate-900/10 disabled:opacity-50"
                        >
                            {isLoading ? 'Analyzing...' : 'End & Analyze'}
                            {!isLoading && <ArrowRight size={14} />}
                        </button>
                    )}
                </header>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-6 py-8 space-y-6">
                    {messages.map(msg => (
                        <ChatBubble key={msg.id} message={msg} />
                    ))}
                    {isLoading && (
                        <div className="flex justify-start w-full animate-in fade-in">
                             <div className="bg-white px-4 py-3 rounded-2xl rounded-tl-none border border-slate-100 flex gap-1 items-center">
                                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></span>
                                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-75"></span>
                                <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-150"></span>
                             </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 bg-white border-t border-slate-100">
                    <form onSubmit={handleSendMessage} className="relative flex items-center gap-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Type naturally... (Enter to send)"
                            disabled={isLoading}
                            className="flex-1 bg-slate-50 border border-slate-200 text-slate-800 text-base rounded-xl px-5 py-4 focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all placeholder:text-slate-400"
                        />
                        <button 
                            type="submit" 
                            disabled={!input.trim() || isLoading}
                            className="absolute right-2 p-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-0 disabled:translate-x-2 transition-all duration-300 shadow-md shadow-blue-600/20"
                        >
                            <Send size={18} />
                        </button>
                    </form>
                </div>
            </div>
        )}

        {/* Review View */}
        {view === AppView.REVIEW && (
             <ReviewSession cards={reviewCards} />
        )}

        {/* Map View */}
        {view === AppView.MAP && (
             <div className="h-full p-6">
                <MindMap nodes={nodes} links={links} />
             </div>
        )}

      </main>
    </div>
  );
}
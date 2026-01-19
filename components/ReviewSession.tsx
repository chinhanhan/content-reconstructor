import React, { useState } from 'react';
import { ReviewCard } from '../types';
import { CheckCircle2, XCircle, BrainCircuit, RefreshCw, HelpCircle, ThumbsUp } from 'lucide-react';

interface ReviewSessionProps {
  cards: ReviewCard[];
}

const ReviewSession: React.FC<ReviewSessionProps> = ({ cards }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [status, setStatus] = useState<'IDLE' | 'CORRECT' | 'WRONG'>('IDLE');
  const [completed, setCompleted] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // Filter for due cards (mock logic: all cards are due for demo)
  const activeCards = cards;
  const currentCard = activeCards[currentIndex];

  const normalize = (s: string) => s.trim().toLowerCase().replace(/[.,!?;]/g, '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard || !userInput.trim()) return;

    // Exact match check
    if (normalize(userInput) === normalize(currentCard.targetPhrase)) {
      setStatus('CORRECT');
    } else {
      setStatus('WRONG');
    }
  };

  const handleOverrideCorrect = () => {
    // User claims they are right (synonym)
    setStatus('CORRECT');
  };

  const handleNext = () => {
    setUserInput('');
    setStatus('IDLE');
    setShowHint(false);
    if (currentIndex < activeCards.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setCompleted(true);
    }
  };

  // Case insensitive split
  const splitSentence = (sentence: string, target: string) => {
    if (!sentence || !target) return { before: '', after: '' };
    
    const lowerSentence = sentence.toLowerCase();
    const lowerTarget = target.toLowerCase();
    const index = lowerSentence.indexOf(lowerTarget);
    
    if (index === -1) {
        // Fallback: AI might have hallucinated a sentence that doesn't strictly contain the phrase
        return { before: sentence, after: '' };
    }
    
    return {
        before: sentence.substring(0, index),
        after: sentence.substring(index + target.length)
    };
  };

  if (!currentCard && !completed) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400">
        <BrainCircuit size={64} className="mb-4 opacity-50" />
        <p>No data loaded yet.</p>
        <p className="text-sm">Start a chat and click "End & Analyze" to generate learning materials.</p>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="flex flex-col items-center justify-center h-full animate-in fade-in duration-500">
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 text-center max-w-md">
          <CheckCircle2 size={64} className="mx-auto text-green-500 mb-6" />
          <h2 className="text-2xl font-serif font-bold text-slate-800 mb-2">Session Complete</h2>
          <p className="text-slate-600 mb-6">You've strengthened your neural pathways.</p>
          <button 
            onClick={() => { setCompleted(false); setCurrentIndex(0); }}
            className="flex items-center justify-center gap-2 mx-auto px-6 py-3 bg-slate-900 text-white rounded-full hover:bg-slate-800 transition-colors"
          >
            <RefreshCw size={18} /> Review Again
          </button>
        </div>
      </div>
    );
  }

  const { before, after } = splitSentence(currentCard.originalSentence, currentCard.targetPhrase);

  return (
    <div className="max-w-3xl mx-auto h-full flex flex-col justify-center px-4">
      <div className="mb-8 text-center">
        <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 mb-2">
          Memory Reconstruction {currentIndex + 1} / {activeCards.length}
        </h2>
        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
          <div 
            className="bg-blue-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${((currentIndex) / activeCards.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden relative min-h-[400px] flex flex-col">
        {/* Context Tag */}
        <div className="absolute top-6 left-6 right-6 flex justify-between items-start">
            <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full uppercase tracking-wide">
                Context: {currentCard.contextDescription}
            </span>
            <span className="text-slate-300 font-serif italic text-xs">Topic: {currentCard.sourceTopic}</span>
        </div>

        <div className="flex-1 flex flex-col justify-center items-center p-8 md:p-12">
           <div className="text-2xl md:text-3xl font-serif leading-relaxed text-slate-800 text-center">
             <span>{before}</span>
             <span className={`inline-block min-w-[100px] border-b-2 mx-2 text-center transition-colors ${
                status === 'IDLE' ? 'border-slate-300' :
                status === 'CORRECT' ? 'border-green-500 text-green-600' :
                'border-red-400 text-red-500'
             }`}>
                {status === 'IDLE' 
                    ? (userInput || '________') 
                    : (status === 'CORRECT' ? currentCard.targetPhrase : userInput)}
             </span>
             <span>{after}</span>
           </div>
           
           {status !== 'IDLE' && status !== 'CORRECT' && (
               <div className="mt-4 flex flex-col items-center animate-in fade-in slide-in-from-bottom-2">
                   <div className="text-slate-500 text-sm mb-2">
                       Correct Answer: <span className="font-bold text-slate-700">{currentCard.targetPhrase}</span>
                   </div>
                   {/* Manual Override Button */}
                   <button 
                     onClick={handleOverrideCorrect}
                     className="text-xs flex items-center gap-1 text-slate-400 hover:text-green-600 transition-colors underline decoration-dotted"
                   >
                     <ThumbsUp size={12} /> I was actually right (Synonym)
                   </button>
               </div>
           )}
        </div>

        <div className="bg-slate-50 p-6 md:p-8 border-t border-slate-100">
           {status === 'IDLE' ? (
             <form onSubmit={handleSubmit} className="flex gap-4">
                <div className="relative flex-1">
                    <input 
                    autoFocus
                    type="text" 
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder={showHint ? `${currentCard.targetPhrase[0]}...` : "Reconstruct the missing piece..."}
                    className="w-full px-6 py-4 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none text-lg transition-all pr-12"
                    />
                    <button 
                        type="button"
                        onClick={() => setShowHint(!showHint)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-500 transition-colors"
                        title="Get a hint (First letter)"
                    >
                        <HelpCircle size={20} />
                    </button>
                </div>
                
                <button 
                  type="submit"
                  disabled={!userInput.trim()}
                  className="bg-blue-600 text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50 disabled:shadow-none transition-all min-w-[120px]"
                >
                  Check
                </button>
             </form>
           ) : (
             <div className="flex flex-col md:flex-row items-center justify-between gap-4 animate-in slide-in-from-bottom-4 duration-300">
                <div className="flex items-center gap-4">
                    {status === 'CORRECT' && (
                        <div className="flex items-center gap-2 text-green-600 font-bold text-lg">
                            <CheckCircle2 size={24} />
                            <span>Correct!</span>
                        </div>
                    )}
                    {status === 'WRONG' && (
                        <div className="flex items-center gap-2 text-red-500 font-bold text-lg">
                            <XCircle size={24} />
                            <span>Keep practicing.</span>
                        </div>
                    )}
                </div>
                <button 
                  onClick={handleNext}
                  autoFocus
                  className="px-8 py-3 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition-colors w-full md:w-auto"
                >
                  {currentIndex < activeCards.length - 1 ? 'Next Memory' : 'Finish'}
                </button>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default ReviewSession;
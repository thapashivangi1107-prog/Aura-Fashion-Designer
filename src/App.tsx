import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronRight, 
  Sparkles, 
  User, 
  Calendar, 
  Palette, 
  Briefcase, 
  Heart, 
  PartyPopper, 
  Coffee, 
  ArrowLeft,
  Loader2,
  RefreshCw,
  DollarSign,
  TrendingUp,
  Gem
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import Markdown from 'react-markdown';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type Step = 'START' | 'GENDER' | 'AGE' | 'OCCASION' | 'BUDGET' | 'COLOR' | 'RESULT';

interface Selection {
  gender: string;
  age: string;
  occasion: string;
  budget: string;
  color: string;
}

interface OutfitResult {
  image: string;
  title: string;
  priceRange: string;
}

export default function App() {
  const [step, setStep] = useState<Step>('START');
  const [selection, setSelection] = useState<Selection>({
    gender: '',
    age: '',
    occasion: '',
    budget: '',
    color: '',
  });
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<OutfitResult[]>([]);

  const updateSelection = (field: keyof Selection, value: string) => {
    setSelection(prev => ({ ...prev, [field]: value }));
  };

  const generateOutfit = async () => {
    setStep('RESULT');
    setLoading(true);
    try {
      // 1. Generate 10 Text Suggestions using structured output
      const textResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `You are a world-class fashion designer. Suggest an exclusive collection of 10 distinct, classy, and elegant outfit variations for a ${selection.gender} (${selection.age}) for a ${selection.occasion} in ${selection.color} color. The budget is ${selection.budget}. For each variation, provide a short catchy title and an estimated price range. DO NOT provide long descriptions or explanations.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                priceRange: { type: Type.STRING },
                imagePrompt: { type: Type.STRING, description: "A highly detailed prompt for an image generator to visualize this specific outfit on a model." }
              },
              required: ["title", "priceRange", "imagePrompt"]
            }
          }
        }
      });

      const outfitData = JSON.parse(textResponse.text || "[]");

      // Helper for delay
      const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

      // Helper for image generation with retry
      const generateImageWithRetry = async (outfit: any, attempt = 0): Promise<string> => {
        try {
          const prompt = `A high-end fashion photography shot of a classy ${selection.gender} model (${selection.age}) wearing: ${outfit.imagePrompt}. The background is a minimalist, high-fashion studio. Elegant lighting, professional composition, 8k resolution, cinematic style.`;
          
          const imageResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
              parts: [{ text: prompt }],
            },
            config: {
              imageConfig: {
                aspectRatio: "3:4",
              },
            },
          });

          for (const part of imageResponse.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
              return `data:image/png;base64,${part.inlineData.data}`;
            }
          }
          return '';
        } catch (err: any) {
          if (err?.message?.includes('429') && attempt < 3) {
            const waitTime = Math.pow(2, attempt) * 2000; // Exponential backoff: 2s, 4s, 8s
            console.warn(`Rate limited. Retrying in ${waitTime}ms...`);
            await delay(waitTime);
            return generateImageWithRetry(outfit, attempt + 1);
          }
          console.error("Image generation failed for an outfit:", err);
          return '';
        }
      };

      // Process in batches of 2 to avoid hitting rate limits too hard
      const finalResults: OutfitResult[] = [];
      const batchSize = 2;
      
      for (let i = 0; i < outfitData.length; i += batchSize) {
        const batch = outfitData.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (outfit: any) => {
            const image = await generateImageWithRetry(outfit);
            return {
              title: outfit.title,
              priceRange: outfit.priceRange,
              image
            };
          })
        );
        finalResults.push(...batchResults);
        
        // Add a small delay between batches
        if (i + batchSize < outfitData.length) {
          await delay(1000);
        }
      }

      setResults(finalResults);
    } catch (error) {
      console.error("Generation failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep('START');
    setSelection({ gender: '', age: '', occasion: '', budget: '', color: '' });
    setResults([]);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 md:p-8 overflow-hidden">
      <AnimatePresence mode="wait">
        {step === 'START' && (
          <motion.div
            key="start"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center space-y-8 max-w-2xl"
          >
            <div className="space-y-2">
              <motion.h2 
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                className="calligraphy text-4xl md:text-6xl text-rose-500"
              >
                Aura
              </motion.h2>
              <h1 className="elegant-title text-3xl md:text-5xl font-light tracking-widest uppercase text-stone-700">
                Your Personal Designer
              </h1>
            </div>
            <p className="text-stone-500 font-light italic text-lg">
              Crafting elegance for every moment of your life.
            </p>
            <button
              onClick={() => setStep('GENDER')}
              className="group relative px-12 py-4 bg-stone-900 text-white rounded-full overflow-hidden transition-all hover:scale-105 active:scale-95"
            >
              <span className="relative z-10 flex items-center gap-2 tracking-widest uppercase text-sm font-medium">
                Begin Consultation <ChevronRight className="w-4 h-4" />
              </span>
              <div className="absolute inset-0 bg-rose-500 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            </button>
          </motion.div>
        )}

        {step === 'GENDER' && (
          <StepContainer 
            title="Who are we designing for?" 
            onBack={() => setStep('START')}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {['Female', 'Male'].map((g) => (
                <OptionCard
                  key={g}
                  label={g}
                  icon={<User className="w-6 h-6" />}
                  selected={selection.gender === g}
                  onClick={() => {
                    updateSelection('gender', g);
                    setStep('AGE');
                  }}
                />
              ))}
            </div>
          </StepContainer>
        )}

        {step === 'AGE' && (
          <StepContainer 
            title="What is the age perspective?" 
            onBack={() => setStep('GENDER')}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {['Toddler/Child', 'Teenager', 'Young Adult', 'Mature Adult'].map((a) => (
                <OptionCard
                  key={a}
                  label={a}
                  icon={<Calendar className="w-6 h-6" />}
                  selected={selection.age === a}
                  onClick={() => {
                    updateSelection('age', a);
                    setStep('OCCASION');
                  }}
                />
              ))}
            </div>
          </StepContainer>
        )}

        {step === 'OCCASION' && (
          <StepContainer 
            title="Select the occasion" 
            onBack={() => setStep('AGE')}
          >
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { id: 'Casual Hangout', icon: <Coffee /> },
                { id: 'Wedding', icon: <Sparkles /> },
                { id: 'Party Wear', icon: <PartyPopper /> },
                { id: 'Formal', icon: <Briefcase /> },
                { id: 'Date', icon: <Heart /> },
              ].map((o) => (
                <OptionCard
                  key={o.id}
                  label={o.id}
                  icon={o.icon}
                  selected={selection.occasion === o.id}
                  onClick={() => {
                    updateSelection('occasion', o.id);
                    setStep('BUDGET');
                  }}
                />
              ))}
            </div>
          </StepContainer>
        )}

        {step === 'BUDGET' && (
          <StepContainer 
            title="What is your budget?" 
            onBack={() => setStep('OCCASION')}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { id: 'Low', icon: <DollarSign className="w-6 h-6" /> },
                { id: 'Mid-Range', icon: <TrendingUp className="w-6 h-6" /> },
                { id: 'Highest / Exclusive', icon: <Gem className="w-6 h-6" /> },
              ].map((b) => (
                <OptionCard
                  key={b.id}
                  label={b.id}
                  icon={b.icon}
                  selected={selection.budget === b.id}
                  onClick={() => {
                    updateSelection('budget', b.id);
                    setStep('COLOR');
                  }}
                />
              ))}
            </div>
          </StepContainer>
        )}

        {step === 'COLOR' && (
          <StepContainer 
            title="Choose your palette" 
            onBack={() => setStep('BUDGET')}
          >
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
              {[
                { name: 'Classic Black', color: '#000000' },
                { name: 'Pure White', color: '#FFFFFF' },
                { name: 'Royal Blue', color: '#002366' },
                { name: 'Emerald Green', color: '#50C878' },
                { name: 'Rose Gold', color: '#B76E79' },
                { name: 'Deep Red', color: '#8B0000' },
                { name: 'Champagne', color: '#F7E7CE' },
                { name: 'Soft Lavender', color: '#E6E6FA' },
              ].map((c) => (
                <button
                  key={c.name}
                  onClick={() => {
                    updateSelection('color', c.name);
                    generateOutfit();
                  }}
                  className="flex flex-col items-center gap-2 group"
                >
                  <div 
                    className="w-16 h-16 rounded-full border-2 border-white shadow-md transition-transform group-hover:scale-110"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="text-xs font-medium text-stone-600 uppercase tracking-tighter">{c.name}</span>
                </button>
              ))}
            </div>
          </StepContainer>
        )}

        {step === 'RESULT' && (
          <motion.div
            key="result"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full max-w-7xl bg-white/40 backdrop-blur-xl rounded-3xl p-6 md:p-10 shadow-2xl border border-white/20"
          >
            <div className="flex items-center justify-between mb-8">
              <div className="space-y-1">
                <h2 className="elegant-title text-3xl md:text-4xl text-stone-800">Exclusive Collection</h2>
                <div className="flex flex-wrap gap-2">
                  <Tag label={selection.gender} />
                  <Tag label={selection.age} />
                  <Tag label={selection.occasion} />
                  <Tag label={selection.budget} />
                  <Tag label={selection.color} />
                </div>
              </div>
              <button 
                onClick={reset}
                className="p-3 bg-white rounded-full shadow-md hover:bg-stone-100 transition-colors"
              >
                <ArrowLeft className="w-6 h-6 text-stone-800" />
              </button>
            </div>

            {loading ? (
              <div className="h-[60vh] flex flex-col items-center justify-center space-y-4">
                <Loader2 className="w-12 h-12 text-rose-500 animate-spin" />
                <p className="calligraphy text-2xl text-stone-600">Curating your exclusive collection of 10...</p>
                <p className="text-stone-400 text-sm italic">Generating high-quality visualizations may take a moment.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 overflow-y-auto max-h-[75vh] pr-2 custom-scrollbar">
                {results.map((res, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="bg-white rounded-2xl overflow-hidden shadow-lg border border-stone-100 flex flex-col group"
                  >
                    <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                      {res.image ? (
                        <img 
                          src={res.image} 
                          alt={res.title} 
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-400">
                          Image failed
                        </div>
                      )}
                      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                        <span className="text-white text-[10px] font-medium uppercase tracking-widest">Design {idx + 1}</span>
                      </div>
                    </div>
                    <div className="p-4 space-y-1 flex-grow flex flex-col justify-center text-center">
                      <h3 className="elegant-title text-sm text-stone-800 leading-tight font-medium">{res.title}</h3>
                      <p className="text-[10px] text-rose-500 font-bold uppercase tracking-tighter">{res.priceRange}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {!loading && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={reset}
                  className="px-8 py-3 bg-stone-900 text-white rounded-full font-medium uppercase tracking-widest hover:bg-rose-500 transition-all flex items-center gap-2 shadow-lg"
                >
                  <RefreshCw className="w-4 h-4" /> New Consultation
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StepContainer({ title, children, onBack }: { title: string; children: React.ReactNode; onBack: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="w-full max-w-3xl space-y-8"
    >
      <div className="flex items-center gap-4">
        <button 
          onClick={onBack}
          className="p-2 hover:bg-white/50 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-stone-600" />
        </button>
        <h2 className="elegant-title text-2xl md:text-4xl text-stone-800">{title}</h2>
      </div>
      {children}
    </motion.div>
  );
}

function OptionCard({ label, icon, selected, onClick }: { label: string; icon: React.ReactNode; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`
        relative p-6 rounded-2xl border-2 transition-all duration-300 group
        ${selected 
          ? 'bg-stone-900 border-stone-900 text-white scale-105 shadow-xl' 
          : 'bg-white/40 border-white/60 text-stone-600 hover:bg-white/60 hover:border-rose-200'}
      `}
    >
      <div className="flex flex-col items-center gap-4">
        <div className={`p-3 rounded-xl ${selected ? 'bg-white/10' : 'bg-stone-100 group-hover:bg-rose-50'}`}>
          {icon}
        </div>
        <span className="font-medium tracking-wide uppercase text-sm">{label}</span>
      </div>
    </button>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <span className="px-3 py-1 bg-rose-50 text-rose-600 text-[10px] font-bold uppercase tracking-widest rounded-full border border-rose-100">
      {label}
    </span>
  );
}

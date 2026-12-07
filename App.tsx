
import React, { useState, useEffect, useRef, useMemo, useCallback, createContext, useContext } from 'react';
import * as d3 from 'd3';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AudioWaveform from './components/AudioWaveform';
import VoiceCloneModal from './components/VoiceCloneModal';
import SplashScreen from './components/SplashScreen';
import LandingPage from './src/components/LandingPage';
import Checklist from './components/Checklist';
import { VOICE_PROFILES } from './constants';
import { VoiceCategory, VoiceProfile, AppLanguage, GenerationSettings, VoiceConfig } from './types';
import { PRIVACY_POLICY, TERMS_OF_SERVICE, ABOUT_MOTIVEAI } from './services/legalContent';
import { 
  generateMotivationalVoice, 
  generate1MinProduction, 
  generateMovieImage, 
  generateGenericScript,
  generateNarrationScript,
  generateImageForLine,
  generateMotionPrompts,
  generateMemePrompts,
  generateCinematicPoster,
  generateTrendingTopics,
  refineScript,
  analyzeVisualScene,
  directorChat,
  TrendingTopic,
  ProductionMood
} from './services/geminiService';
import { applyVoiceEffects } from './lib/audioEffects';
import { useVoiceSynthesis } from './hooks/useVoiceSynthesis';

// Firebase Imports
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  collection, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  limit, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp, 
  doc,
  getDocFromServer,
  handleFirestoreError,
  OperationType,
  User,
  Timestamp,
  getDocs
} from './firebase';

// --- Firebase Context ---
interface FirebaseContextType {
  user: User | null;
  loading: boolean;
  isGuest: boolean;
  login: () => Promise<void>;
  continueAsGuest: () => void;
  logout: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (!context) throw new Error('useFirebase must be used within a FirebaseProvider');
  return context;
};

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: any;
}

class ErrorBoundary extends React.Component<any, any> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cinema-bg flex items-center justify-center p-6">
          <div className="glass-card p-12 max-w-lg w-full text-center space-y-8 border-cinema-red/30">
            <div className="w-20 h-20 bg-cinema-red/10 rounded-full flex items-center justify-center text-4xl mx-auto shadow-2xl">⚠️</div>
            <div className="space-y-4">
              <h2 className="text-3xl font-black text-cinema-text italic uppercase tracking-tighter">Neural Engine Error</h2>
              <p className="text-cinema-muted text-sm leading-relaxed">The production matrix encountered a critical anomaly. Please refresh the studio or contact support.</p>
            </div>
            <button 
              onClick={() => window.location.reload()} 
              className="w-full py-5 bg-cinema-red text-white rounded-2xl text-[11px] font-black uppercase tracking-widest hover:bg-red-500 transition-all shadow-xl active:scale-95"
            >
              Restart Neural Engine
            </button>
            {process.env.NODE_ENV !== 'production' && (
              <pre className="text-[10px] text-cinema-red/60 text-left bg-black/40 p-6 rounded-2xl overflow-auto max-h-40 border border-cinema-red/10">
                {this.state.error?.message || String(this.state.error)}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(() => {
    return sessionStorage.getItem('motiveai_guest_mode') === 'true';
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsGuest(false);
        sessionStorage.removeItem('motiveai_guest_mode');
        // Sync user profile to Firestore
        const userRef = doc(db, 'users', currentUser.uid);
        try {
          const userSnap = await getDocFromServer(userRef);
          if (!userSnap.exists()) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: currentUser.displayName,
              email: currentUser.email,
              photoURL: currentUser.photoURL,
              role: 'user', // Default role
              createdAt: serverTimestamp()
            });
          } else {
            // Update only mutable fields
            await updateDoc(userRef, {
              displayName: currentUser.displayName,
              photoURL: currentUser.photoURL,
              email: currentUser.email
            }).catch(err => handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`));
          }
        } catch (error) {
          console.error("Error syncing user profile:", error);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const login = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') {
        console.warn("Login popup was closed by the user before completion.");
      } else {
        console.error("Login failed:", error);
        alert("Login failed: " + (error.message || "Unknown error"));
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setIsGuest(false);
      sessionStorage.removeItem('motiveai_guest_mode');
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const continueAsGuest = () => {
    setIsGuest(true);
    sessionStorage.setItem('motiveai_guest_mode', 'true');
  };

  return (
    <FirebaseContext.Provider value={{ user, loading, isGuest, login, logout, continueAsGuest }}>
      {children}
    </FirebaseContext.Provider>
  );
};

type Mode = 'meme' | 'explain' | 'roast' | 'script' | 'poster' | 'visual';
type View = 'main' | 'privacy' | 'terms' | 'about';

interface ModeState {
  id?: string;
  text: string;
  audioUrl: string | null;
  audioBlob: Blob | null;
  data?: any;
  voiceStatus: 'Draft' | 'Generating' | 'Ready';
  images?: (string | null)[];
  isImagesGenerating?: boolean;
  retryingIndices?: Set<number>;
  motionPrompts?: string;
  audioFormat?: 'wav' | 'mp3';
}

const PriceChart = ({ data }: { data: number[] }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    const width = 300, height = 100, margin = { top: 10, right: 10, bottom: 20, left: 10 };
    const x = d3.scaleLinear().domain([0, data.length - 1]).range([margin.left, width - margin.right]);
    const y = d3.scaleLinear().domain([d3.min(data) || 0, d3.max(data) || 100]).range([height - margin.bottom, margin.top]);
    const line = d3.line<number>().x((_, i) => x(i)).y(d => y(d)).curve(d3.curveMonotoneX);
    const area = d3.area<number>().x((_, i) => x(i)).y0(height - margin.bottom).y1(d => y(d)).curve(d3.curveMonotoneX);
    const gradient = svg.append("defs").append("linearGradient").attr("id", "chart-gradient").attr("x1", "0%").attr("y1", "0%").attr("x2", "0%").attr("y2", "100%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#FACC15").attr("stop-opacity", 0.4);
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#FACC15").attr("stop-opacity", 0);
    svg.append("path").datum(data).attr("fill", "url(#chart-gradient)").attr("d", area);
    svg.append("path").datum(data).attr("fill", "none").attr("stroke", "#FACC15").attr("stroke-width", 3).attr("stroke-linecap", "round").attr("d", line).attr("stroke-dasharray", function() { return (this as any).getTotalLength(); }).attr("stroke-dashoffset", function() { return (this as any).getTotalLength(); }).transition().duration(2000).ease(d3.easeExpOut).attr("stroke-dashoffset", 0);
    svg.selectAll(".dot").data(data).enter().append("circle").attr("cx", (_, i) => x(i)).attr("cy", d => y(d)).attr("r", 0).attr("fill", "#FFFFFF").transition().delay((_, i) => i * 150).duration(500).attr("r", 3);
  }, [data]);

  return <svg ref={svgRef} width="100%" height="100" viewBox="0 0 300 100" preserveAspectRatio="none" className="overflow-visible" />;
};

const StockCard = ({ name }: { name: string }) => {
  const [chartData] = useState(() => Array.from({ length: 7 }, () => 40 + Math.random() * 60));
  const latestValue = chartData[chartData.length - 1].toFixed(2);
  const prevValue = chartData[chartData.length - 2];
  const change = (((chartData[chartData.length - 1] - prevValue) / prevValue) * 100).toFixed(1);
  const isPositive = parseFloat(change) >= 0;

  return (
    <div className="bg-cinema-surface/50 border border-cinema-border rounded-[2rem] p-8 shadow-2xl space-y-6 animate-in fade-in slide-in-from-right-8 duration-700 backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-[10px] font-black text-cinema-muted uppercase tracking-widest">Hype Market Index</span>
          <h4 className="text-2xl font-outfit font-black text-cinema-text italic truncate max-w-[180px]">{name}</h4>
        </div>
        <div className="text-right">
          <div className={`text-[11px] font-black uppercase tracking-widest ${isPositive ? 'text-green-400' : 'text-cinema-red'}`}>
            {isPositive ? '▲' : '▼'} {Math.abs(parseFloat(change))}%
          </div>
          <div className="text-3xl font-black text-cinema-text italic tracking-tighter">₿ {latestValue}</div>
        </div>
      </div>
      <div className="h-24 w-full bg-black/40 rounded-2xl p-2 relative overflow-hidden"><PriceChart data={chartData} /></div>
      <div className="flex justify-between items-center text-[9px] font-black text-cinema-muted uppercase tracking-[0.3em]">
        <span>7D PERFORMANCE</span>
        <span className="text-cinema-gold">LIVE SENTIMENT ENGINE</span>
      </div>
    </div>
  );
};

const StoryboardFrame = React.memo(({ index, image, text, onShare, large = false }: { 
  index: number, image: string | null, text: string, onShare: (img: string, text: string) => void, large?: boolean
}) => (
  <div className={`space-y-6 group animate-in fade-in duration-700 card-entrance ${large ? 'max-w-xl mx-auto' : ''}`}>
    <div className="relative aspect-[9/16] rounded-[2.5rem] overflow-hidden border border-cinema-border bg-black/40 shadow-2xl group-hover:shadow-cinema-gold/10 transition-all duration-500">
       {!image ? (
         <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
            <div className="w-10 h-10 border-2 border-cinema-red border-t-transparent rounded-full animate-spin"></div>
            <span className="text-[11px] font-black text-cinema-muted uppercase tracking-widest animate-pulse">Neural Render {index+1}</span>
         </div>
       ) : (
         <>
           <img src={image} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" alt="AI Parody" loading="lazy" referrerPolicy="no-referrer" />
           <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
           <div className="absolute top-6 right-6 flex flex-col gap-3">
             <button onClick={() => onShare(image, text)} className="p-4 bg-black/60 backdrop-blur-xl rounded-full text-cinema-gold opacity-0 group-hover:opacity-100 transition-all border border-cinema-gold/20 hover:bg-cinema-gold hover:text-black hover:scale-110 active:scale-95 shadow-2xl">
               <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
             </button>
           </div>
         </>
       )}
    </div>
    {text && <div className="bg-cinema-surface/40 backdrop-blur-md p-6 rounded-3xl border border-cinema-border/50"><p className="text-cinema-text/80 text-sm font-medium leading-relaxed italic border-l-4 border-cinema-red/40 pl-6">{text}</p></div>}
  </div>
));

const TrendingTopicsGrid = ({ topics, onUse }: { topics: TrendingTopic[], onUse: (t: TrendingTopic) => void }) => (
  <div className="space-y-16 animate-in fade-in zoom-in-95 duration-1000">
    <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-cinema-border pb-6 md:pb-10 gap-4">
       <h3 className="text-2xl md:text-4xl font-black text-cinema-text italic tracking-tighter uppercase flex items-center gap-4 md:gap-8"><div className="w-8 md:w-12 h-1 md:h-1.5 bg-cinema-gold" /> Real-Time Trend Matrix</h3>
       <div className="flex items-center gap-3 ml-12 md:ml-0">
         <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
         <span className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-widest">Grounding: Enabled</span>
       </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
      {topics.map((t, i) => (
        <div key={i} className="bg-cinema-surface/40 border border-cinema-border rounded-[1.5rem] md:rounded-[2rem] p-6 md:p-8 flex flex-col justify-between group hover:border-cinema-gold/50 transition-all duration-500 shadow-xl relative overflow-hidden backdrop-blur-xl">
           <div className="absolute top-0 right-0 px-4 py-1.5 bg-cinema-gold text-black text-[9px] font-black uppercase tracking-tighter italic opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">Trending</div>
           <div className="space-y-4">
              <div className="text-[9px] font-black text-cinema-red uppercase tracking-[0.3em]">{t.category}</div>
              <h4 className="text-xl font-black text-cinema-text italic tracking-tighter line-clamp-1">{t.title}</h4>
              <p className="text-[10px] text-cinema-muted font-bold uppercase tracking-wider leading-relaxed line-clamp-2">{t.why_trending}</p>
              <div className="bg-black/40 p-4 rounded-2xl border border-cinema-border/50 group-hover:bg-black/60 transition-colors">
                <span className="text-[9px] font-black text-cinema-muted uppercase tracking-widest">Meme Hook:</span>
                <p className="text-[10px] text-cinema-text/70 italic mt-1">"{t.meme_hook}"</p>
              </div>
           </div>
           <button 
             onClick={() => onUse(t)}
             className="mt-8 w-full py-3.5 rounded-2xl bg-white/5 text-cinema-text text-[10px] font-black uppercase tracking-widest border border-cinema-border group-hover:bg-cinema-gold group-hover:text-black group-hover:border-cinema-gold transition-all duration-300"
           >
             Activate Template
           </button>
        </div>
      ))}
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { user, loading: authLoading, isGuest, login, continueAsGuest, logout } = useFirebase();
  const [showLanding, setShowLanding] = useState(true);
  const [showSplash, setShowSplash] = useState(false);
  
  // Guest usage tracking
  const [guestGenerationCount, setGuestGenerationCount] = useState(() => {
    return parseInt(localStorage.getItem('motiveai_guest_usage') || '0');
  });

  const incrementGuestUsage = useCallback(() => {
    if (isGuest && !user) {
      const newCount = guestGenerationCount + 1;
      setGuestGenerationCount(newCount);
      localStorage.setItem('motiveai_guest_usage', newCount.toString());
      return newCount;
    }
    return 0;
  }, [isGuest, user, guestGenerationCount]);

  const isLimitExceeded = isGuest && !user && guestGenerationCount >= 5;
  const [activeTab, setActiveTab] = useState<'home' | 'library'>('home');
  const [activeView, setActiveView] = useState<View>('main');
  const [activeMode, setActiveMode] = useState<Mode>('meme');
  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage>('english');
  const [mood, setMood] = useState<ProductionMood>('Roast');
  const [audioFormat, setAudioFormat] = useState<'wav' | 'mp3'>('mp3');
  const [inputText, setInputText] = useState('');
  const [descriptionText, setDescriptionText] = useState('');
  const [selectedProductionStep, setSelectedProductionStep] = useState<string>('Narrative Drafted');
  const [trendingTopics, setTrendingTopics] = useState<TrendingTopic[]>([]);
  
  // Audio Controls State
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [volume, setVolume] = useState(1.0);
  
  const [scriptState, setScriptState] = useState<ModeState>({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', images: [], retryingIndices: new Set(), audioFormat: 'mp3' });
  const [explainState, setExplainState] = useState<ModeState>({ text: '', audioUrl: null, audioBlob: null, data: null, voiceStatus: 'Draft', images: [], isImagesGenerating: false, retryingIndices: new Set(), audioFormat: 'mp3' });
  const [roastState, setRoastState] = useState<ModeState>({ text: '', audioUrl: null, audioBlob: null, data: null, voiceStatus: 'Draft', images: [], isImagesGenerating: false, retryingIndices: new Set(), audioFormat: 'mp3' });
  const [posterState, setPosterState] = useState<ModeState>({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', images: [], retryingIndices: new Set(), audioFormat: 'mp3' });
  const [memeState, setMemeState] = useState<{ urls: string[], isGenerating: boolean }>({ urls: [], isGenerating: false });
  const [directorState, setDirectorState] = useState<{ text: string }>({ text: '' });
  
  // New Gemini Intelligence States
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'ai', text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [refineInput, setRefineInput] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [visualAnalysis, setVisualAnalysis] = useState<{ title: string, genre: string, analysis: string, suggestedScript: string } | null>(null);
  const [visualFile, setVisualFile] = useState<File | null>(null);
  const [visualPreview, setVisualPreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const { speak, stop, isSynthesizing: isVoiceSynthesizing, isPlaying: isVoicePlaying, error: voiceError } = useVoiceSynthesis();
  
  const [availableVoices, setAvailableVoices] = useState<VoiceProfile[]>(VOICE_PROFILES);
  const [pastProductions, setPastProductions] = useState<any[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<VoiceProfile>(VOICE_PROFILES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCloneModal, setShowCloneModal] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // --- Firestore Sync ---
  const [userProductions, setUserProductions] = useState<any[]>([]);
  const [userVoices, setUserVoices] = useState<VoiceProfile[]>([]);

  useEffect(() => {
    if (!user) {
      setUserProductions([]);
      setUserVoices([]);
      setPastProductions([]);
      setAvailableVoices(VOICE_PROFILES);
      return;
    }

    // Sync productions
    const productionsPath = `users/${user.uid}/productions`;
    const qProductions = query(collection(db, productionsPath), orderBy('createdAt', 'desc'), limit(20));
    const unsubProductions = onSnapshot(qProductions, (snapshot) => {
      const prods = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setUserProductions(prods);
      setPastProductions(prods);
    }, (err) => handleFirestoreError(err, OperationType.LIST, productionsPath));

    // Sync cloned voices
    const voicesPath = `users/${user.uid}/voices`;
    const qVoices = query(collection(db, voicesPath), orderBy('createdAt', 'desc'));
    const unsubVoices = onSnapshot(qVoices, (snapshot) => {
      const clonedVoices = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: VoiceCategory.CLONED,
          name: data.name,
          description: `Clone of ${data.baseVoice}`,
          baseVoice: data.baseVoice,
          icon: '🎙️',
          tags: ['Cloned'],
          isCloned: true,
          settings: data.settings,
          config: data.config || {
            pitch: data.settings?.pitch || 1.0,
            rate: data.settings?.speed || 1.0,
            volume: 1,
            bassBoost: 0,
            reverbAmount: 0.2,
            pauseMs: 500,
            filterType: 'allpass',
            filterFrequency: 1000
          },
          recordingUrl: data.recordingUrl,
          firestoreId: doc.id
        } as VoiceProfile;
      });
      setUserVoices(clonedVoices);
      setAvailableVoices([...clonedVoices, ...VOICE_PROFILES]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, voicesPath));

    return () => {
      unsubProductions();
      unsubVoices();
    };
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  // Sync audio controls with the ref
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
      audioRef.current.volume = volume;
    }
  }, [playbackSpeed, volume, isPlaying]);

  const ensureApiKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      const hasKey = await aistudio.hasSelectedApiKey();
      if (!hasKey) await aistudio.openSelectKey();
    }
  };

  const handlePlay = useCallback(async (url: string) => {
    if (!audioRef.current) return;
    if (audioRef.current.src !== url) audioRef.current.src = url;
    try { 
      // Re-apply rates on play to handle some browser inconsistencies
      audioRef.current.playbackRate = playbackSpeed;
      audioRef.current.volume = volume;
      await audioRef.current.play(); 
      setIsPlaying(true); 
    } catch (e) { console.error(e); }
  }, [playbackSpeed, volume]);

  const handlePause = useCallback(() => { audioRef.current?.pause(); setIsPlaying(false); }, []);

  const handleReset = useCallback(() => {
    setInputText('');
    setDescriptionText('');
    setTrendingTopics([]);
    setScriptState({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', images: [], retryingIndices: new Set(), audioFormat: 'mp3' });
    setExplainState({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', data: null, images: [], isImagesGenerating: false, retryingIndices: new Set(), audioFormat: 'mp3' });
    setRoastState({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', data: null, images: [], isImagesGenerating: false, retryingIndices: new Set(), audioFormat: 'mp3' });
    setPosterState({ text: '', audioUrl: null, audioBlob: null, voiceStatus: 'Draft', images: [], retryingIndices: new Set(), audioFormat: 'mp3' });
    setMemeState({ urls: [], isGenerating: false });
    setDirectorState({ text: '' });
    setChatMessages([]);
    setVisualAnalysis(null);
    setVisualPreview(null);
    setVisualFile(null);
    setSelectedProductionStep('Narrative Drafted'); setError(null); setActiveView('main');
  }, []);

  const currentModeState = () => {
    if (activeMode === 'script') return scriptState;
    if (activeMode === 'explain') return explainState;
    if (activeMode === 'roast') return roastState;
    if (activeMode === 'poster') return posterState;
    return null;
  };

  const productionSteps = useMemo(() => {
    const state = currentModeState();
    return {
      script: !!(state?.text || memeState.urls.length > 0 || (activeMode === 'poster' && state?.images?.length)),
      voice: !!state?.audioUrl,
      visual: (state?.images?.some(img => !!img)) || (memeState.urls.length > 0),
      motion: !!directorState.text,
      voiceStatus: state?.voiceStatus || 'Draft'
    };
  }, [scriptState, explainState, roastState, posterState, memeState, directorState, activeMode]);

  const handleSynthesizeVoice = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached (5/5). Please sign in to unlock unlimited neural synthesis.");
      return;
    }
    await ensureApiKey();
    const state = currentModeState();
    if (!state?.text) return;
    
    const updateStatus = (status: 'Draft' | 'Generating' | 'Ready') => {
      if (activeMode === 'script') setScriptState(s => ({ ...s, voiceStatus: status }));
      else if (activeMode === 'explain') setExplainState(s => ({ ...s, voiceStatus: status }));
      else if (activeMode === 'roast') setRoastState(s => ({ ...s, voiceStatus: status }));
      else if (activeMode === 'poster') setPosterState(s => ({ ...s, voiceStatus: status }));
    };

    updateStatus('Generating');
    try {
      const finalBlob = await speak(state.text, selectedVoice, playbackSpeed, volume);
      if (finalBlob) {
        const audioUrl = URL.createObjectURL(finalBlob);
        const newState: any = { ...state, audioUrl, audioBlob: finalBlob, voiceStatus: 'Ready' };
        
        if (activeMode === 'script') setScriptState(newState);
        else if (activeMode === 'explain') setExplainState(newState);
        else if (activeMode === 'roast') setRoastState(newState);
        else if (activeMode === 'poster') setPosterState(newState);
        
        setSelectedProductionStep('Neural Voice Synced');
        incrementGuestUsage();
        
        if (user && state.id) {
          const path = `users/${user.uid}/productions`;
          await updateDoc(doc(db, path, state.id), {
            audioUrl: audioUrl,
            voiceStatus: 'Ready'
          }).catch(err => handleFirestoreError(err, OperationType.UPDATE, path));
        }
      } else {
        throw new Error("Voice synthesis failed to produce audio.");
      }
    } catch (err) {
      setError("Neural voice sync failed.");
      updateStatus('Draft');
    }
  };

  const processImageBatch = async (targetName: string, prompts: string[], styleDirective: string = "", setFn: (updater: (prev: ModeState) => ModeState) => void, productionId?: string) => {
    setFn(prev => ({ ...prev, isImagesGenerating: true }));
    const generatedImages: string[] = [];
    for (let i = 0; i < prompts.length; i++) {
        try {
          const url = await generateImageForLine(targetName, prompts[i], styleDirective);
          generatedImages[i] = url;
          setFn(prev => { const newImages = [...(prev.images || [])]; newImages[i] = url; return { ...prev, images: newImages }; });
          
          if (user && productionId) {
            const path = `users/${user.uid}/productions`;
            await updateDoc(doc(db, path, productionId), {
              images: generatedImages
            }).catch(err => handleFirestoreError(err, OperationType.UPDATE, path));
          }
        } catch (err) { console.error(`Render ${i+1} fail`); }
    }
    setFn(prev => ({ ...prev, isImagesGenerating: false }));
  };

  const handleTriggerVisuals = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached. Sign in to unlock unlimited visual rendering.");
      return;
    }
    await ensureApiKey();
    const state = currentModeState();
    if (!state) return;
    setSelectedProductionStep('Neural Parody Rendered');
    let prompts: string[] = [], name = inputText || "MotiveAI";
    const style = state.data?.visualTheme || "";
    if (activeMode === 'script') {
       prompts = state.text.split(/[.!?]+/).filter(s => s.trim().length > 5).map(p => p.trim());
       setScriptState(prev => ({ ...prev, images: new Array(prompts.length).fill(null) }));
       processImageBatch(name, prompts, style, setScriptState);
    } else if (state.data?.segments) {
       prompts = state.data.segments.map((s: any) => s.visualPrompt);
       if (activeMode === 'explain') {
         setExplainState(prev => ({ ...prev, images: new Array(prompts.length).fill(null) }));
         processImageBatch(name, prompts, style, setExplainState);
       } else if (activeMode === 'roast') {
         setRoastState(prev => ({ ...prev, images: new Array(prompts.length).fill(null) }));
         processImageBatch(name, prompts, style, setRoastState);
       }
    }
    incrementGuestUsage();
  };

  const handleTriggerMotion = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached. Sign in to unlock advanced motion mapping.");
      return;
    }
    await ensureApiKey();
    const state = currentModeState();
    if (!state?.text) return;
    try {
      const motionText = await generateMotionPrompts(state.text);
      setDirectorState({ text: motionText });
      setSelectedProductionStep('Motion Design');
      incrementGuestUsage();
    } catch (err) { setError("Motion map generation failed."); }
  };

  const handleRefineScript = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached. Sign in to unlock the AI Script Doctor.");
      return;
    }
    if (!refineInput) return;
    const state = currentModeState();
    if (!state?.text) return;
    
    await ensureApiKey();
    setIsRefining(true);
    try {
      const refined = await refineScript(state.text, refineInput, selectedLanguage);
      const newState = { ...state, text: refined, voiceStatus: 'Draft' as const, audioUrl: null, audioBlob: null };
      if (activeMode === 'script') setScriptState(newState);
      else if (activeMode === 'explain') setExplainState(newState);
      else if (activeMode === 'roast') setRoastState(newState);
      setRefineInput('');
      incrementGuestUsage();
    } catch (err) {
      setError("Script refinement failed.");
    } finally {
      setIsRefining(false);
    }
  };

  const handleDirectorChat = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatInput('');
    setIsChatLoading(true);
    
    await ensureApiKey();
    try {
      const state = currentModeState();
      const context = {
        activeMode,
        mood,
        language: selectedLanguage,
        currentScript: state?.text,
        hasAudio: !!state?.audioUrl,
        hasImages: !!state?.images?.length
      };
      const response = await directorChat(userMsg, context, chatMessages);
      setChatMessages(prev => [...prev, { role: 'ai', text: response }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'ai', text: "I'm sorry, I'm having trouble connecting to the studio right now." }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleVisualAnalysis = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached. Sign in to continue scene intelligence analysis.");
      return;
    }
    if (!visualPreview || !visualFile) return;
    setIsAnalyzing(true);
    setError(null);
    
    await ensureApiKey();
    try {
      const result = await analyzeVisualScene(visualPreview, visualFile.type);
      setVisualAnalysis(result);
      setInputText(result.title);
      incrementGuestUsage();
    } catch (err) {
      setError("Visual analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    if (isLimitExceeded) {
      setError("Guest limit reached (5/5). Sign in to continue creating cinematic masterpieces.");
      return;
    }
    const trimmedInput = inputText.toLowerCase().trim();
    if (!trimmedInput) { setError("Target name or title required."); return; }
    
    setIsGenerating(true); 
    setError(null);
    setTrendingTopics([]);

    // Keyword: trend
    if (trimmedInput === 'trend') {
      try {
        const trends = await generateTrendingTopics(selectedLanguage);
        setTrendingTopics(trends);
        setSelectedProductionStep('Narrative Drafted');
      } catch (err: any) {
        setError("Failed to fetch trends.");
      } finally {
        setIsGenerating(false);
      }
      return;
    }
    try {
      if (activeMode === 'script') {
        const text = await generateNarrationScript(
          inputText, 
          'Explain', 
          mood, 
          selectedLanguage, 
          selectedVoice.name.split(' (')[0]
        );
        const id = crypto.randomUUID();
        setScriptState({ id, text, audioUrl: null, audioBlob: null, voiceStatus: 'Draft', images: [], retryingIndices: new Set(), audioFormat: 'mp3' });
        
        incrementGuestUsage();

        if (user) {
          const path = `users/${user.uid}/productions`;
          await setDoc(doc(db, path, id), {
            id,
            userId: user.uid,
            type: 'script',
            title: inputText,
            script: text,
            createdAt: serverTimestamp()
          }).catch(err => handleFirestoreError(err, OperationType.CREATE, path));
        }
      } else if (activeMode === 'explain' || activeMode === 'roast') {
        const type = activeMode === 'explain' ? 'explain' : 'roast';
        const result = await generate1MinProduction(inputText, mood, type, selectedLanguage);
        const prompts = result.segments.map((s: any) => s.visualPrompt);
        const style = result.visualTheme || "";
        const id = crypto.randomUUID();
        const newState = { 
          id, text: result.voiceScript, audioUrl: null, audioBlob: null, voiceStatus: result.voiceStatus as any, 
          data: result, images: new Array(prompts.length).fill(null), isImagesGenerating: true, retryingIndices: new Set(), audioFormat: 'mp3'
        };

        incrementGuestUsage();

        if (activeMode === 'explain') {
          setExplainState(newState); processImageBatch(inputText, prompts, style, setExplainState, id);
        } else {
          setRoastState(newState); processImageBatch(inputText, prompts, style, setRoastState, id);
        }
        if (user) {
          const path = `users/${user.uid}/productions`;
          await setDoc(doc(db, path, id), {
            id,
            userId: user.uid,
            type,
            title: inputText,
            script: result.voiceScript,
            settings: { mood, language: selectedLanguage },
            createdAt: serverTimestamp()
          }).catch(err => handleFirestoreError(err, OperationType.CREATE, path));
        }
      } else if (activeMode === 'meme') {
        setMemeState({ urls: [], isGenerating: true });
        const prompts = await generateMemePrompts(inputText, mood);
        const urls: string[] = [];
        const memeStyle = "High-end digital painting caricature. Humorous and vibrant cinematic color palette.";
        for (const p of prompts) { try { const url = await generateMovieImage(p, memeStyle); urls.push(url); setMemeState(prev => ({ ...prev, urls: [...urls] })); } catch (e) {}}
        setMemeState({ urls, isGenerating: false });
        
        incrementGuestUsage();

        if (user && urls.length > 0) {
          const path = `users/${user.uid}/productions`;
          const id = crypto.randomUUID();
          await setDoc(doc(db, path, id), {
            id,
            userId: user.uid,
            type: 'meme',
            title: inputText,
            images: urls,
            createdAt: serverTimestamp()
          }).catch(err => handleFirestoreError(err, OperationType.CREATE, path));
        }
      } else if (activeMode === 'poster') {
        const id = crypto.randomUUID();
        setPosterState({ id, text: '', images: [null], isImagesGenerating: true, audioUrl: null, audioBlob: null, voiceStatus: 'Draft', retryingIndices: new Set(), audioFormat: 'mp3' });
        const posterUrl = await generateCinematicPoster(inputText, descriptionText || "A mysterious and epic story.");
        setPosterState(prev => ({ ...prev, images: [posterUrl], isImagesGenerating: false, text: `The Cinematic Poster for ${inputText} is ready for production.` }));
        
        incrementGuestUsage();

        if (user && posterUrl) {
          const path = `users/${user.uid}/productions`;
          await setDoc(doc(db, path, id), {
            id,
            userId: user.uid,
            type: 'poster',
            title: inputText,
            images: [posterUrl],
            createdAt: serverTimestamp()
          }).catch(err => handleFirestoreError(err, OperationType.CREATE, path));
        }
      }
      setSelectedProductionStep('Narrative Drafted');
    } catch (err: any) { setError(err.message || "Production failed."); } finally { setIsGenerating(false); }
  };

  const handleDeleteProduction = async (id: string) => {
    if (!user) return;
    const path = `users/${user.uid}/productions`;
    try {
      await deleteDoc(doc(db, path, id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleDeleteVoice = async (name: string) => {
    if (!user) return;
    const path = `users/${user.uid}/voices`;
    try {
      const q = query(collection(db, path), where('name', '==', name), limit(1));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        await deleteDoc(doc(db, path, snapshot.docs[0].id));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleDownloadBundle = () => {
    const state = currentModeState();
    if (activeMode === 'meme') { memeState.urls.forEach((url, i) => { const l = document.createElement('a'); l.href = url; l.download = `MotiveAI_Meme_${i+1}.png`; l.click(); }); return; }
    if (state?.text) { const b = new Blob([state.text], { type: 'text/plain' }); const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = `MotiveAI_Script.txt`; l.click(); }
    if (state?.audioUrl) { 
      const ext = state.audioFormat || 'mp3';
      const l = document.createElement('a'); l.href = state.audioUrl; l.download = `MotiveAI_Audio.${ext}`; l.click(); 
    }
    state?.images?.forEach((img, i) => { if (img) { const l = document.createElement('a'); l.href = img; l.download = `MotiveAI_Poster_${i+1}.png`; l.click(); } });
  };

  const handleShareFrame = async (imageUrl: string, text?: string) => {
    if (navigator.share) {
      try { const r = await fetch(imageUrl); const b = await r.blob(); const f = new File([b], 'meme.png', { type: 'image/png' }); await navigator.share({ title: 'MotiveAI', text: `Parody: ${text}`, files: [f] }); } catch (err) { console.error(err); }
    } else { const l = document.createElement('a'); l.href = imageUrl; l.download = `MotiveAI_Meme.png`; l.click(); }
  };

  const renderStoryboard = (state: ModeState) => {
    if (activeMode === 'poster') {
      return (
        <div className="space-y-12 mt-12 border-t border-white/5 pt-12 text-center">
           <h3 className="text-2xl font-black text-white italic uppercase tracking-widest flex items-center justify-center gap-4"><div className="w-8 h-1 bg-red-600"></div> Cinematic Masterpiece</h3>
           <StoryboardFrame index={0} image={state.images?.[0] || null} text="" onShare={handleShareFrame} large={true} />
        </div>
      );
    }
    let segments: any[] = activeMode === 'script' ? state.text.split(/[.!?]+/).filter(s => s.trim().length > 5).map(s => ({ text: s.trim() })) : (state.data?.segments || []);
    if (segments.length === 0 || (!state.images?.some(i => !!i) && !state.isImagesGenerating)) return null;
    return (
      <div className="space-y-12 mt-12 border-t border-white/5 pt-12">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-black text-white italic uppercase tracking-widest flex items-center gap-4"><div className="w-8 h-1 bg-red-600"></div> Storyboard Matrix</h3>
          {state.isImagesGenerating && <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></div><span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Rendering</span></div>}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {segments.map((seg, i) => <StoryboardFrame key={i} index={i} image={state.images?.[i] || null} text={seg.text} onShare={handleShareFrame} />)}
        </div>
      </div>
    );
  };

  const state = currentModeState();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-cinema-bg flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-cinema-gold border-t-transparent rounded-full animate-spin shadow-[0_0_20px_rgba(250,204,21,0.3)]"></div>
      </div>
    );
  }

  if (!user && !isGuest) {
    return <LandingPage onStart={login} onLogin={login} onContinueAsGuest={continueAsGuest} />;
  }

  return (
    <>
      <SplashScreen />
      <div className="min-h-screen flex flex-col bg-cinema-bg selection:bg-cinema-gold selection:text-black">
        {!showSplash && <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />}
        {showCloneModal && <VoiceCloneModal onClose={() => setShowCloneModal(false)} onSuccess={async (name, blob, base, sets) => { 
          if (user) {
            const path = `users/${user.uid}/voices`;
            const id = crypto.randomUUID();
            // Default config for cloned voices
            const defaultConfig: VoiceConfig = {
              pitch: sets.pitch,
              rate: sets.speed,
              volume: 1,
              bassBoost: 0,
              reverbAmount: 0.2,
              pauseMs: 500,
              filterType: 'allpass',
              filterFrequency: 1000
            };
            await setDoc(doc(db, path, id), {
              id,
              userId: user.uid,
              name,
              baseVoice: base,
              settings: sets,
              config: defaultConfig,
              createdAt: serverTimestamp()
            }).catch(err => handleFirestoreError(err, OperationType.CREATE, path));
          }
        }} />}
        
        {activeView !== 'main' ? (
          <main className="flex-1 max-w-4xl mx-auto py-24 px-6 animate-in fade-in duration-700">
            <button onClick={() => setActiveView('main')} className="text-[11px] font-black text-cinema-gold uppercase tracking-widest hover:text-white mb-16 flex items-center gap-3 group transition-all">
              <svg className="w-5 h-5 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg> 
              Back to Studio
            </button>
            <div className="prose prose-invert prose-red max-w-none prose-headings:font-outfit prose-headings:italic prose-headings:tracking-tighter" dangerouslySetInnerHTML={{ __html: activeView === 'privacy' ? PRIVACY_POLICY : activeView === 'terms' ? TERMS_OF_SERVICE : ABOUT_MOTIVEAI }} />
          </main>
        ) : activeTab === 'library' ? (
          <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-12 space-y-12 md:space-y-16 animate-in fade-in duration-1000">
            {isGuest && !user && (
              <div className="bg-cinema-surface/50 border border-cinema-gold/20 rounded-[2.5rem] p-12 text-center space-y-10 shadow-3xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-64 h-64 bg-cinema-gold/5 blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="w-24 h-24 bg-cinema-gold/10 rounded-full flex items-center justify-center text-4xl mx-auto shadow-2xl border border-cinema-gold/20">📜</div>
                <div className="space-y-4">
                  <h3 className="text-4xl font-black text-cinema-text italic uppercase tracking-tighter">Your Archives are localized</h3>
                  <p className="text-cinema-muted text-sm max-w-lg mx-auto leading-relaxed uppercase font-bold tracking-widest">Guest sessions do not persist in the Neural Vault. Synchronize your neural link to save productions across all devices.</p>
                </div>
                <div className="flex flex-col sm:flex-row justify-center gap-6">
                  <button onClick={login} className="px-12 py-5 bg-cinema-gold text-black rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] hover:scale-105 transition-all shadow-cinema-gold/30 shadow-2xl">Initialize Secure Sync</button>
                  <button onClick={() => setActiveTab('home')} className="px-12 py-5 bg-white/5 text-cinema-text rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] border border-cinema-border hover:bg-white/10 transition-all">Continue as Guest</button>
                </div>
              </div>
            )}
            
            <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-cinema-border pb-6 md:pb-10 gap-4">
              <h3 className="text-3xl md:text-4xl font-black text-cinema-text italic tracking-tighter uppercase flex items-center gap-4 md:gap-8">
                <div className="w-8 md:w-12 h-1 md:h-1.5 bg-cinema-gold" /> Neural Archives
              </h3>
              <span className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-widest">{pastProductions.length} Productions Logged</span>
            </div>

            {pastProductions.length === 0 && availableVoices.filter(v => v.isCloned).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 space-y-8 text-center">
                <div className="w-24 h-24 bg-cinema-surface rounded-full flex items-center justify-center text-4xl shadow-2xl border border-cinema-border">🗄️</div>
                <div className="space-y-4">
                  <h4 className="text-2xl font-black text-cinema-text italic uppercase">Archives Empty</h4>
                  <p className="text-cinema-muted text-sm max-w-xs mx-auto">Your neural production history will appear here once you synthesize your first vision.</p>
                </div>
                <button onClick={() => setActiveTab('home')} className="px-10 py-4 bg-cinema-gold text-black rounded-2xl text-[11px] font-black uppercase tracking-widest hover:scale-105 transition-all">Return to Studio</button>
              </div>
            ) : (
              <div className="space-y-24">
                {/* Productions Section */}
                {pastProductions.length > 0 && (
                  <div className="space-y-10">
                    <div className="flex items-center gap-4">
                      <div className="w-2 h-8 bg-cinema-red"></div>
                      <h4 className="text-2xl font-black text-white italic uppercase tracking-widest">Synthesized Visions</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                      {pastProductions.map((prod, i) => (
                        <div key={prod.id || i} className="glass-card p-8 space-y-6 border-cinema-border/50 hover:border-cinema-gold/30 transition-all group">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black text-cinema-red uppercase tracking-[0.3em]">{prod.type}</span>
                            <span className="text-[9px] font-bold text-cinema-muted uppercase tracking-widest">
                              {prod.createdAt?.toDate ? prod.createdAt.toDate().toLocaleDateString() : 'Recent'}
                            </span>
                          </div>
                          <h4 className="text-xl font-black text-cinema-text italic tracking-tighter line-clamp-1">{prod.title}</h4>
                          {prod.images?.[0] && (
                            <div className="aspect-video rounded-2xl overflow-hidden border border-cinema-border">
                              <img src={prod.images[0]} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt={prod.title} referrerPolicy="no-referrer" />
                            </div>
                          )}
                          <p className="text-[10px] text-cinema-muted line-clamp-3 italic leading-relaxed">{prod.script}</p>
                          <div className="pt-6 border-t border-cinema-border/30 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <button 
                                onClick={() => {
                                  setActiveTab('home');
                                  setActiveMode(prod.type);
                                  setInputText(prod.title);
                                  // In a real app, we'd restore the full state
                                }}
                                className="text-[10px] font-black text-cinema-gold uppercase tracking-widest hover:text-white transition-colors"
                              >
                                Restore Matrix
                              </button>
                              <button 
                                onClick={() => handleDeleteProduction(prod.id)}
                                className="text-[10px] font-black text-cinema-red/50 uppercase tracking-widest hover:text-cinema-red transition-colors"
                              >
                                Delete
                              </button>
                            </div>
                            {prod.audioUrl && (
                              <button onClick={() => handlePlay(prod.audioUrl)} className="w-10 h-10 bg-cinema-surface rounded-full flex items-center justify-center text-cinema-text hover:bg-cinema-gold hover:text-black transition-all">
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Cloned Voices Section */}
                {availableVoices.filter(v => v.isCloned).length > 0 && (
                  <div className="space-y-10">
                    <div className="flex items-center gap-4">
                      <div className="w-2 h-8 bg-cinema-gold"></div>
                      <h4 className="text-2xl font-black text-white italic uppercase tracking-widest">Neural Clones</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      {availableVoices.filter(v => v.isCloned).map((voice, i) => (
                        <div key={i} className="bg-cinema-surface/40 border border-cinema-border rounded-[2rem] p-8 flex flex-col justify-between group hover:border-cinema-gold/50 transition-all duration-500 shadow-xl relative overflow-hidden backdrop-blur-xl">
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black text-cinema-gold uppercase tracking-[0.3em]">Cloned</span>
                              <button 
                                onClick={() => handleDeleteVoice(voice.name)}
                                className="text-[9px] font-black text-cinema-red/50 uppercase tracking-widest hover:text-cinema-red transition-colors"
                              >
                                Purge
                              </button>
                            </div>
                            <div className="text-3xl">{voice.icon}</div>
                            <h4 className="text-xl font-black text-cinema-text italic tracking-tighter">{voice.name}</h4>
                            <p className="text-[10px] text-cinema-muted font-bold uppercase tracking-wider leading-relaxed">{voice.description}</p>
                          </div>
                          <button 
                            onClick={() => {
                              setSelectedVoice(voice);
                              setActiveTab('home');
                            }}
                            className="mt-8 w-full py-3.5 rounded-2xl bg-white/5 text-cinema-text text-[10px] font-black uppercase tracking-widest border border-cinema-border group-hover:bg-cinema-gold group-hover:text-black group-hover:border-cinema-gold transition-all duration-300"
                          >
                            Assign to Studio
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        ) : (
          <main className={`flex-1 max-w-7xl mx-auto w-full p-4 md:p-12 space-y-12 md:space-y-16 transition-all duration-1000 ease-out ${showSplash ? 'opacity-0 translate-y-8' : 'opacity-100 translate-y-0'}`}>
            <div className="flex flex-col lg:flex-row items-start justify-between gap-8 md:gap-16">
              {/* Feature Selection Sidebar */}
              <div className="w-full lg:w-72 space-y-4 md:space-y-6 shrink-0 lg:sticky lg:top-32">
                <h3 className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-[0.3em] md:tracking-[0.4em] italic ml-4 mb-4 md:mb-6">Neural Modules</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-3">
                  {[
                    {id: 'poster', label: 'Movie Poster', icon: '📽️'},
                    {id: 'visual', label: 'Visual Studio', icon: '🔍'},
                    {id: 'meme', label: 'Meme Posters', icon: '🖼️'}, 
                    {id: 'explain', label: '1-Min Explain', icon: '📽️'}, 
                    {id: 'roast', label: '1-Min Roast', icon: '🔥'},
                    {id: 'script', label: 'Narrative Studio', icon: '🎙️'}
                  ].map(m => (
                    <button 
                      key={m.id} 
                      onClick={() => { setActiveMode(m.id as Mode); setError(null); }} 
                      className={`px-6 md:px-8 py-4 md:py-5 rounded-xl md:rounded-2xl font-black text-[10px] md:text-[11px] uppercase tracking-widest transition-all text-left flex items-center gap-4 md:gap-5 border shadow-xl ${activeMode === m.id ? 'bg-cinema-gold border-cinema-gold text-black scale-105 shadow-cinema-gold/20' : 'bg-cinema-surface border-cinema-border text-cinema-text hover:bg-cinema-border/50'}`}
                    >
                      <span className="text-lg md:text-xl">{m.icon}</span> {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Main Interaction Area */}
              <div className="flex-1 w-full space-y-12">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-black/40 p-1.5 md:p-2 rounded-[1.25rem] md:rounded-[2rem] border border-cinema-border/50 flex justify-between backdrop-blur-3xl shadow-2xl relative overflow-hidden group">
                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
                    {['Normal', 'Roast', 'Hard'].map(m => (
                      <button 
                        key={m} 
                        onClick={() => setMood(m as any)} 
                        className={`flex-1 py-3.5 md:py-4.5 rounded-xl md:rounded-[1.25rem] text-[10px] md:text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500 relative z-10 ${mood === m ? 'bg-cinema-text text-black shadow-2xl scale-[1.02] -translate-y-0.5' : 'text-cinema-muted hover:text-cinema-text hover:bg-white/5'}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="bg-black/40 p-1.5 md:p-2 rounded-[1.25rem] md:rounded-[2rem] border border-cinema-border/50 flex justify-between backdrop-blur-3xl shadow-2xl relative overflow-hidden group">
                    <div className="absolute inset-0 bg-gradient-to-br from-cinema-red/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
                    {['English', 'Hindi', 'Hinglish'].map(l => (
                      <button 
                        key={l} 
                        onClick={() => setSelectedLanguage(l.toLowerCase() as AppLanguage)} 
                        className={`flex-1 py-3.5 md:py-4.5 rounded-xl md:rounded-[1.25rem] text-[10px] md:text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500 relative z-10 ${selectedLanguage === l.toLowerCase() ? 'bg-cinema-red text-white shadow-2xl scale-[1.02] -translate-y-0.5 shadow-cinema-red/20' : 'text-cinema-muted hover:text-cinema-text hover:bg-white/5'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-8">
                   {activeMode === 'visual' ? (
                     <div className="space-y-12 animate-in fade-in duration-1000">
                        <div className="flex items-center justify-between border-b border-cinema-border pb-10">
                          <h3 className="text-4xl font-black text-cinema-text italic tracking-tighter uppercase flex items-center gap-8">
                            <div className="w-12 h-1.5 bg-cinema-gold" /> Visual Scene Studio
                          </h3>
                          <span className="text-[11px] font-black text-cinema-muted uppercase tracking-widest">Gemini Vision: Active</span>
                        </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
                      <div className="space-y-4 md:space-y-6">
                        <label className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-widest ml-4">Neural Input Source</label>
                        <div 
                          onClick={() => document.getElementById('visual-upload')?.click()}
                          className={`aspect-video rounded-[1.5rem] md:rounded-[2.5rem] border-2 border-dashed transition-all duration-500 cursor-pointer flex flex-col items-center justify-center gap-4 md:gap-6 overflow-hidden relative group ${visualPreview ? 'border-cinema-gold' : 'border-cinema-border hover:border-cinema-muted bg-black/40'}`}
                        >
                          {visualPreview ? (
                            <>
                              <img src={visualPreview} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" alt="Inspiration" referrerPolicy="no-referrer" />
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                                <span className="text-[10px] md:text-[11px] font-black text-white uppercase tracking-widest px-4 md:px-6 py-2 md:py-3 border border-white/20 rounded-full">Change Image</span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-cinema-surface flex items-center justify-center text-2xl md:text-3xl shadow-2xl transition-transform group-hover:scale-110">🖼️</div>
                              <div className="text-center px-4">
                                <span className="block text-[10px] md:text-[11px] font-black text-cinema-text uppercase tracking-widest">Upload Scene</span>
                                <span className="block text-[8px] md:text-[9px] font-bold text-cinema-muted uppercase tracking-widest mt-1">PNG, JPG up to 10MB</span>
                              </div>
                            </>
                          )}
                              <input 
                                id="visual-upload"
                                type="file" 
                                accept="image/*" 
                                className="hidden" 
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setVisualFile(file);
                                    const reader = new FileReader();
                                    reader.onloadend = () => setVisualPreview(reader.result as string);
                                    reader.readAsDataURL(file);
                                  }
                                }} 
                              />
                            </div>
                          </div>

                          {visualAnalysis ? (
                            <div className="bg-cinema-surface/50 border border-cinema-border rounded-[1.5rem] md:rounded-[2.5rem] p-6 md:p-10 space-y-6 md:space-y-8 animate-in slide-in-from-right-8 backdrop-blur-xl shadow-2xl">
                               <div className="space-y-2 md:space-y-3">
                                 <span className="text-[10px] md:text-[11px] font-black text-cinema-red uppercase tracking-widest">Detected Genre</span>
                                 <h4 className="text-2xl md:text-3xl font-black text-cinema-text italic">{visualAnalysis.genre}</h4>
                               </div>
                               <div className="space-y-2 md:space-y-3">
                                 <span className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-widest">Visual Intelligence</span>
                                 <p className="text-xs md:text-sm text-cinema-text/70 italic leading-relaxed border-l-2 border-cinema-border pl-4 md:pl-6">{visualAnalysis.analysis}</p>
                               </div>
                               <div className="space-y-2 md:space-y-3">
                                 <span className="text-[10px] md:text-[11px] font-black text-cinema-gold uppercase tracking-widest">Suggested Title</span>
                                 <p className="text-xl md:text-2xl font-black text-cinema-text italic tracking-tight">{visualAnalysis.title}</p>
                               </div>
                               <button 
                                 onClick={() => {
                                   setActiveMode('explain');
                                   setInputText(visualAnalysis.title);
                                   setExplainState(s => ({ ...s, text: visualAnalysis.suggestedScript }));
                                 }}
                                 className="w-full py-4 md:py-5 bg-cinema-gold text-black rounded-xl md:rounded-2xl text-[10px] md:text-[11px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-xl shadow-cinema-gold/10"
                               >
                                 Initialize Concept Production
                               </button>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center p-8 md:p-12 border border-cinema-border rounded-[1.5rem] md:rounded-[2.5rem] bg-cinema-surface/20 backdrop-blur-sm">
                               <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-cinema-surface flex items-center justify-center text-lg md:text-xl mb-4 md:mb-6">💡</div>
                               <p className="text-cinema-muted text-xs md:text-sm italic leading-relaxed max-w-xs">Upload a cinematic reference to let Gemini analyze the visual potential and generate a production blueprint.</p>
                            </div>
                          )}
                        </div>

                        <button 
                          disabled={isAnalyzing || !visualPreview}
                          onClick={handleVisualAnalysis}
                          className="w-full py-8 rounded-[2rem] bg-cinema-gold text-black font-black text-xl uppercase tracking-[0.3em] hover:scale-[1.02] transition-all disabled:opacity-50 disabled:scale-100 shadow-2xl shadow-cinema-gold/20 active:scale-95"
                        >
                          {isAnalyzing ? 'Analyzing Visual Data...' : 'Activate Scene Intelligence'}
                        </button>
                     </div>
                   ) : (
                     <div className="space-y-6">
                       <div className="relative group">
                        <input 
                          type="text"
                          value={inputText} 
                          onChange={(e) => setInputText(e.target.value)} 
                          placeholder={activeMode === 'poster' ? "Enter Film Title..." : "Enter movie title or 'trend' for topics..."} 
                          className="w-full bg-cinema-surface/50 border border-cinema-border rounded-[1.5rem] md:rounded-[2rem] px-6 md:px-10 py-5 md:py-8 text-lg md:text-2xl font-outfit font-black text-cinema-text outline-none focus:border-cinema-gold shadow-2xl transition-all placeholder:text-cinema-muted/30 backdrop-blur-xl" 
                        />
                        <div className="absolute top-1/2 -translate-y-1/2 right-10 text-[11px] font-black text-cinema-muted uppercase tracking-[0.4em] pointer-events-none group-focus-within:text-cinema-gold transition-colors">Neural Target</div>
                      </div>

                      {activeMode === 'poster' && (
                        <div className="relative group animate-in slide-in-from-top-6">
                          <textarea 
                            value={descriptionText} 
                            onChange={(e) => setDescriptionText(e.target.value)} 
                            placeholder="Describe the visual vibe, key characters, or plot elements for the poster..." 
                            className="w-full h-32 md:h-40 bg-cinema-surface/50 border border-cinema-border rounded-[1.5rem] md:rounded-[2.5rem] p-6 md:p-10 text-base md:text-xl font-outfit font-bold text-cinema-text outline-none focus:border-cinema-gold shadow-2xl transition-all placeholder:text-cinema-muted/30 backdrop-blur-xl resize-none" 
                          />
                          <div className="absolute top-10 right-10 text-[11px] font-black text-cinema-muted uppercase tracking-[0.4em] pointer-events-none group-focus-within:text-cinema-gold transition-colors">Visual Vibe</div>
                        </div>
                      )}

                      <button disabled={isGenerating} onClick={handleGenerate} className="w-full py-6 md:py-8 rounded-[1.5rem] md:rounded-[2.5rem] bg-cinema-red text-white font-black text-lg md:text-2xl tracking-[0.2em] md:tracking-[0.5em] hover:bg-red-500 shadow-2xl shadow-cinema-red/20 transition-all disabled:opacity-50 active:scale-95 group overflow-hidden relative animate-pulse-glow">
                        <div className="relative z-10 uppercase">{isGenerating ? 'Synthesizing Production...' : `Initialize ${activeMode === 'script' ? 'Narrative Engine' : activeMode}`}</div>
                        <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                      </button>

                      {isGuest && !user && (
                        <div className="bg-cinema-surface/30 border border-cinema-border/50 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-1.5 bg-black/40 rounded-full overflow-hidden">
                              <div className="h-full bg-cinema-gold transition-all duration-1000" style={{ width: `${(guestGenerationCount / 5) * 100}%` }}></div>
                            </div>
                            <span className="text-[10px] font-black text-cinema-muted uppercase tracking-widest">{guestGenerationCount} / 5 Generations Used</span>
                          </div>
                          <div className="flex items-center gap-6">
                            <p className="text-[9px] font-bold text-cinema-text/60 uppercase tracking-tighter italic">Sign in to save archives & unlock unlimited neural power</p>
                            <button onClick={login} className="text-[10px] font-black text-cinema-gold uppercase tracking-widest hover:text-white transition-colors underline underline-offset-4 decoration-cinema-gold/30">Sync with Google</button>
                          </div>
                        </div>
                      )}
                    </div>
                   )}
                </div>
              </div>

                {error && <div className="p-6 bg-cinema-red/10 border border-cinema-red/30 rounded-2xl text-cinema-red text-[11px] font-black uppercase text-center tracking-widest shadow-xl animate-in shake backdrop-blur-md">{error}</div>}

                {trendingTopics.length > 0 && (
                  <TrendingTopicsGrid 
                    topics={trendingTopics} 
                    onUse={(t) => {
                      setInputText(t.title);
                      setActiveMode(t.recommended_mode.toLowerCase() as Mode);
                      if (t.recommended_mode === 'Hard') setMood('Hard');
                      else if (t.recommended_mode === 'Roast') setMood('Roast');
                      else setMood('Normal');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}

                {/* Render Results */}
                {state?.text && (
                  <div className="bg-cinema-surface/40 border border-cinema-border rounded-[2rem] md:rounded-[3rem] p-6 md:p-16 space-y-12 md:space-y-16 shadow-2xl animate-in zoom-in-95 duration-700 backdrop-blur-xl">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-8 border-b border-cinema-border pb-8 md:pb-12">
                      <div className="flex-1 space-y-3 md:space-y-4">
                        <h2 className="text-4xl md:text-7xl font-black text-cinema-text italic tracking-tighter uppercase leading-tight cinematic-text-gradient">{state.data?.title || (activeMode === 'poster' ? inputText : 'Neural Draft')}</h2>
                        <div className="flex flex-wrap items-center gap-3 md:gap-4">
                           <span className={`text-[9px] md:text-[11px] font-black uppercase tracking-widest px-4 md:px-5 py-1.5 md:py-2 rounded-full border shadow-sm transition-all ${state.voiceStatus === 'Ready' ? 'bg-cinema-gold/10 border-cinema-gold text-cinema-gold' : 'bg-cinema-surface border-cinema-border text-cinema-muted'}`}>Neural Logic: {state.voiceStatus}</span>
                           {(state.data?.category || activeMode === 'poster') && <span className="text-[9px] md:text-[11px] font-black uppercase tracking-widest text-cinema-red bg-cinema-red/10 px-4 md:px-5 py-1.5 md:py-2 rounded-full border border-cinema-red/20">
                             {state.data?.category || 'Poster'} Profile
                           </span>}
                        </div>
                      </div>
                      <button onClick={handleDownloadBundle} className="shrink-0 px-8 md:px-10 py-4 md:py-5 bg-white/5 text-cinema-text border border-cinema-border rounded-xl md:rounded-2xl text-[10px] md:text-[11px] font-black uppercase tracking-widest hover:bg-cinema-text hover:text-black transition-all shadow-xl active:scale-95 hover:scale-105">Export Production Bundle</button>
                    </div>

                    {state.data && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10">
                        <div className="p-6 md:p-10 bg-cinema-red/5 rounded-2xl md:rounded-[2.5rem] border border-cinema-red/20 space-y-4 md:space-y-6 shadow-inner relative overflow-hidden group">
                           <div className="absolute top-0 right-0 w-32 h-32 bg-cinema-red/10 blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:scale-150 transition-transform duration-1000" />
                           <div className="flex items-center justify-between relative z-10">
                             <span className="text-[10px] md:text-[12px] font-black text-cinema-red uppercase tracking-widest">Sentient Score</span>
                             <span className="text-3xl md:text-4xl font-black text-cinema-text italic">#{state.data.rating}</span>
                           </div>
                           <div className="h-2 w-full bg-black/40 rounded-full overflow-hidden shadow-inner relative z-10">
                             <div className="h-full bg-gradient-to-r from-cinema-red to-orange-500 animate-pulse" style={{ width: `${Math.min(100, Math.max(0, parseFloat(state.data.rating) * 10))}%` }}></div>
                           </div>
                           <p className="text-[10px] md:text-[11px] text-cinema-muted font-bold italic tracking-wider leading-relaxed border-t border-cinema-border pt-4 md:pt-6 uppercase relative z-10">{state.data.visualTheme}</p>
                        </div>
                        <StockCard name={inputText} />
                      </div>
                    )}

                    {state.text && activeMode !== 'poster' && (
                      <div className="relative space-y-8 md:space-y-12">
                        <div className="relative">
                          <p className="text-cinema-text/90 text-xl md:text-3xl leading-relaxed font-medium italic border-l-[6px] md:border-l-[8px] border-cinema-red pl-6 md:pl-12 py-3 md:py-4 whitespace-pre-wrap drop-shadow-sm">{state.text}</p>
                          <div className="absolute -left-3 md:-left-4 top-0 w-1 md:w-1.5 h-full bg-cinema-red/20 blur-sm" />
                        </div>
                        
                        {/* Script Doctor Tool */}
                        <div className="bg-black/40 border border-cinema-border rounded-2xl md:rounded-[2.5rem] p-6 md:p-10 space-y-4 md:space-y-6 shadow-2xl">
                           <div className="flex items-center justify-between">
                             <h4 className="text-[10px] md:text-[11px] font-black text-cinema-red uppercase tracking-widest flex items-center gap-2 md:gap-3">
                               <span className="text-xl md:text-2xl">🩺</span> AI Script Doctor
                             </h4>
                             <span className="text-[8px] md:text-[9px] font-black text-cinema-muted uppercase tracking-widest">Intelligence: Gemini 3 Flash</span>
                           </div>
                           <div className="flex flex-col md:flex-row gap-4">
                             <input 
                               type="text" 
                               value={refineInput}
                               onChange={(e) => setRefineInput(e.target.value)}
                               placeholder="e.g., 'Make it more dramatic'..."
                               className="flex-1 bg-cinema-surface/50 border border-cinema-border rounded-xl md:rounded-2xl px-6 md:px-8 py-3 md:py-4 text-xs md:text-sm text-cinema-text outline-none focus:border-cinema-gold transition-all backdrop-blur-sm"
                             />
                             <button 
                               disabled={isRefining || !refineInput}
                               onClick={handleRefineScript}
                               className="px-8 md:px-10 py-3 md:py-4 bg-cinema-red text-white rounded-xl md:rounded-2xl text-[10px] md:text-[11px] font-black uppercase tracking-widest hover:bg-red-500 transition-all disabled:opacity-50 shadow-xl active:scale-95"
                             >
                               {isRefining ? 'Refining...' : 'Refine Script'}
                             </button>
                           </div>
                        </div>
                      </div>
                    )}

                    {activeMode !== 'poster' && (
                      <div className="flex flex-wrap gap-4 md:gap-6 pt-4 md:pt-6">
                        <button onClick={handleTriggerVisuals} className="flex-1 md:flex-none px-8 md:px-12 py-4 md:py-6 bg-cinema-surface text-cinema-gold rounded-xl md:rounded-2xl text-[10px] md:text-[12px] font-black uppercase tracking-widest border border-cinema-gold/20 hover:bg-cinema-gold hover:text-black transition-all shadow-xl active:scale-95">🔄 Re-render Visual Matrix</button>
                        <button onClick={handleTriggerMotion} className="flex-1 md:flex-none px-8 md:px-12 py-4 md:py-6 bg-cinema-surface text-purple-400 rounded-xl md:rounded-2xl text-[10px] md:text-[12px] font-black uppercase tracking-widest border border-purple-400/20 hover:bg-purple-600 hover:text-white transition-all shadow-xl active:scale-95">🎥 Generate Motion Map</button>
                      </div>
                    )}

                    {renderStoryboard(state!)}
                    
                    {directorState.text && (
                      <div className="p-6 md:p-12 bg-black/40 rounded-2xl md:rounded-[3rem] border border-purple-500/20 space-y-6 md:space-y-8 shadow-inner animate-in slide-in-from-bottom-8 backdrop-blur-xl">
                        <h4 className="text-[10px] md:text-[12px] font-black text-purple-400 uppercase tracking-[0.2em] md:tracking-[0.3em] flex items-center gap-4 md:gap-6"><div className="w-8 md:w-10 h-1 bg-purple-500" /> Director's Motion Design</h4>
                        <p className="text-cinema-text/70 font-mono text-xs md:text-sm italic leading-loose tracking-wide border-l border-purple-500/30 pl-6 md:pl-8">{directorState.text}</p>
                      </div>
                    )}
                  </div>
                )}

                {activeMode === 'meme' && (memeState.urls.length > 0 || memeState.isGenerating) && (
                  <div className="bg-cinema-surface/40 border border-cinema-border rounded-[2rem] md:rounded-[3rem] p-6 md:p-16 space-y-12 md:space-y-16 shadow-2xl animate-in zoom-in-95 duration-700 backdrop-blur-xl">
                    <h3 className="text-3xl md:text-5xl font-black text-cinema-text italic tracking-tighter uppercase border-b border-cinema-border pb-8 md:pb-12 flex items-center gap-4 md:gap-8"><div className="w-8 md:w-12 h-1 md:h-1.5 bg-cinema-red" /> Neural Parody Variants</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
                       {memeState.isGenerating && memeState.urls.length < 3 && Array.from({ length: 3 - memeState.urls.length }).map((_, i) => <div key={i} className="aspect-[9/16] bg-black/40 border border-cinema-border rounded-2xl md:rounded-[2.5rem] flex flex-col items-center justify-center gap-6 md:gap-8 shadow-inner"><div className="w-10 h-10 border-[3px] border-cinema-red border-t-transparent rounded-full animate-spin"></div><span className="text-[10px] md:text-[11px] font-black text-cinema-muted uppercase tracking-widest animate-pulse">Synthesizing...</span></div>)}
                       {memeState.urls.map((url, i) => <StoryboardFrame key={i} index={i} image={url} text="" onShare={handleShareFrame} />)}
                    </div>
                  </div>
                )}

              {/* Voice-Over TTS Studio - Special Column */}
               <div className="w-full lg:w-80 space-y-10 shrink-0">
                 <div className="bg-cinema-surface/50 border border-cinema-border rounded-[2rem] p-8 space-y-8 backdrop-blur-3xl shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-cinema-gold/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:scale-125 transition-transform duration-1000" />
                    
                    <div className="space-y-2 relative z-10">
                      <h3 className="text-[10px] font-black text-cinema-gold uppercase tracking-[0.4em] italic">Voice Matrix</h3>
                      <h4 className="text-xl font-black text-cinema-text italic uppercase">Narration TTS Studio</h4>
                    </div>

                    <div className="space-y-6 relative z-10">
                      <div className="p-4 bg-black/40 rounded-2xl border border-cinema-border/50 space-y-3">
                        <span className="text-[9px] font-black text-cinema-muted uppercase tracking-widest">Active Profiler</span>
                        <div className="flex items-center gap-4">
                          <span className="text-2xl">{selectedVoice.icon}</span>
                          <div>
                            <div className="text-[10px] font-black text-cinema-text uppercase">{selectedVoice.name}</div>
                            <div className="text-[8px] font-bold text-cinema-muted uppercase tracking-widest leading-tight">{selectedVoice.description.slice(0, 40)}...</div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex justify-between items-center text-[9px] font-black text-cinema-muted uppercase tracking-widest">
                          <span>Playback Pulse</span>
                          <span className="text-cinema-gold">{playbackSpeed}x Velocity</span>
                        </div>
                        <AudioWaveform isPlaying={isVoicePlaying || isVoiceSynthesizing} speed={playbackSpeed} />
                      </div>

                      <div className="space-y-4 pt-4 border-t border-cinema-border/30">
                         <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black text-cinema-muted uppercase tracking-widest">Narrative Engine</span>
                            {isVoiceSynthesizing && <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-cinema-red animate-ping"></div> <span className="text-[8px] font-black text-cinema-red uppercase">Chunking Data</span></div>}
                         </div>
                         <button 
                          disabled={isVoiceSynthesizing || !state?.text}
                          onClick={handleSynthesizeVoice}
                          className="w-full py-4 bg-cinema-text text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-cinema-gold transition-all shadow-xl disabled:opacity-50"
                         >
                           {isVoiceSynthesizing ? 'Streaming Narrative...' : 'Activate Voice Over'}
                         </button>
                      </div>

                      <div className="p-4 bg-cinema-red/5 border border-cinema-red/20 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-[8px] font-black text-cinema-red uppercase tracking-widest">
                           <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"></path></svg>
                           Directives
                        </div>
                        <ul className="text-[7px] text-cinema-muted font-bold uppercase tracking-wider space-y-1">
                          <li>• 2-3 Sentences per Neural Chunk</li>
                          <li>• Auto-continuation Protocol Enabled</li>
                          <li>• Dynamic Error Fallback (Web Speech API)</li>
                        </ul>
                      </div>
                    </div>
                 </div>

                 <Checklist 
                   steps={productionSteps}
                   selectedStep={selectedProductionStep}
                   onSelectStep={setSelectedProductionStep}
                 />
               </div>
            </div>
          </main>
        )}
        {!showSplash && <Footer setView={setActiveView} />}
        
        {/* Director's Assistant Chat */}
        {!showSplash && (
          <div className="fixed bottom-4 md:bottom-10 right-4 md:right-10 z-50 flex flex-col items-end gap-4 md:gap-6">
            {showChat && (
              <div className="w-[calc(100vw-32px)] md:w-[420px] h-[500px] md:h-[600px] bg-cinema-surface border border-cinema-border rounded-[2rem] md:rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-12 backdrop-blur-2xl">
                <div className="p-6 md:p-8 bg-cinema-red flex items-center justify-between shadow-lg">
                  <div className="flex items-center gap-3 md:gap-4">
                    <span className="text-2xl md:text-3xl drop-shadow-lg">🎬</span>
                    <div className="flex flex-col">
                      <span className="text-[10px] md:text-[11px] font-black text-white uppercase tracking-[0.2em]">Director's Assistant</span>
                      <span className="text-[8px] md:text-[9px] font-bold text-white/70 uppercase tracking-widest">Gemini Neural Link</span>
                    </div>
                  </div>
                  <button onClick={() => setShowChat(false)} className="text-white/70 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full">
                    <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-4 md:space-y-6 custom-scrollbar bg-black/20">
                  {chatMessages.length === 0 && (
                    <div className="text-center py-10 md:py-16 space-y-6 md:space-y-8">
                      <div className="w-16 h-16 md:w-20 md:h-20 bg-cinema-surface rounded-full flex items-center justify-center text-2xl md:text-3xl mx-auto shadow-2xl border border-cinema-border">🤖</div>
                      <div className="space-y-2 md:space-y-3">
                        <p className="text-cinema-text/80 text-xs md:text-sm italic leading-relaxed px-4">"I'm your Creative AI Assistant. Give me a topic and let's create some viral content!"</p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2 md:gap-3 px-4">
                        {['My lazy brother', 'Cricket fever', 'Mere dost ki shadi'].map(suggestion => (
                          <button key={suggestion} onClick={() => setChatInput(suggestion)} className="px-3 md:px-4 py-1.5 md:py-2 bg-cinema-surface border border-cinema-border rounded-full text-[8px] md:text-[9px] font-black text-cinema-muted uppercase hover:bg-cinema-border hover:text-cinema-gold transition-all shadow-md">{suggestion}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {chatMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2`}>
                      <div className={`max-w-[85%] p-4 md:p-5 rounded-2xl md:rounded-3xl text-xs md:text-sm leading-relaxed shadow-xl ${msg.role === 'user' ? 'bg-cinema-red text-white rounded-tr-none' : 'bg-cinema-surface text-cinema-text/90 border border-cinema-border rounded-tl-none'}`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {isChatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-cinema-surface border border-cinema-border p-4 md:p-5 rounded-2xl md:rounded-3xl rounded-tl-none flex gap-2 shadow-xl">
                        <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-cinema-red rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-cinema-red rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-cinema-red rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 md:p-6 bg-cinema-surface/80 border-t border-cinema-border backdrop-blur-md">
                  <div className="relative">
                    <input 
                      type="text" 
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleDirectorChat()}
                      placeholder="Consult the director..."
                      className="w-full bg-black/40 border border-cinema-border rounded-xl md:rounded-2xl px-6 md:px-8 py-4 md:py-5 text-xs md:text-sm text-cinema-text outline-none focus:border-cinema-gold transition-all pr-14 md:pr-16 shadow-inner"
                    />
                    <button 
                      onClick={handleDirectorChat}
                      disabled={!chatInput.trim() || isChatLoading}
                      className="absolute right-3 md:right-4 top-1/2 -translate-y-1/2 text-cinema-gold disabled:text-cinema-muted transition-all hover:scale-110 active:scale-90"
                    >
                      <svg className="w-6 h-6 md:w-8 md:h-8" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
            <button 
              onClick={() => setShowChat(!showChat)}
              className={`w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center text-3xl md:text-4xl shadow-[0_0_30px_rgba(239,68,68,0.4)] transition-all hover:scale-110 active:scale-90 animate-pulse-glow ${showChat ? 'bg-cinema-text text-black' : 'bg-cinema-red text-white'}`}
            >
              {showChat ? '✕' : '🎬'}
            </button>
          </div>
        )}

        <audio ref={audioRef} onEnded={() => setIsPlaying(false)} className="hidden" />
      </div>
    </>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AppContent />
      </FirebaseProvider>
    </ErrorBoundary>
  );
};

export default App;


import React, { useState, useRef, useEffect } from 'react';
import { GenerationSettings } from '../types';
import { GoogleGenAI, Type } from "@google/genai";

interface VoiceCloneModalProps {
  onClose: () => void;
  onSuccess: (name: string, recording: Blob, baseVoice: string, settings: GenerationSettings) => void;
}

const VoiceCloneModal: React.FC<VoiceCloneModalProps> = ({ onClose, onSuccess }) => {
  const [cloneName, setCloneName] = useState('');
  const [selectedBase, setSelectedBase] = useState('Puck');
  const [settings, setSettings] = useState<GenerationSettings>({
    speed: 1.0,
    pitch: 1.0,
    intensity: 80,
    emphasis: true
  });
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [status, setStatus] = useState<'idle' | 'recording' | 'processing' | 'analyzing' | 'success'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [uploadedBlob, setUploadedBlob] = useState<Blob | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const baseVoices = [
    { name: 'Puck', label: 'Male (Titan)', icon: '⚡' },
    { name: 'Fenrir', label: 'Male (Warlord)', icon: '☢️' },
    { name: 'Kore', label: 'Soft (Wisdom)', icon: '🧘' },
    { name: 'Zephyr', label: 'Female (Spark)', icon: '✨' },
    { name: 'Charon', label: 'Female (Sarge)', icon: '🎖️' }
  ];

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const analyzeAudioSignature = async (blob: Blob) => {
    setStatus('analyzing');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const base64Audio = await blobToBase64(blob);
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: blob.type || 'audio/wav',
                data: base64Audio
              }
            },
            {
              text: `Analyze this voice sample. Recommend the best matching base voice from this list: [Puck, Fenrir, Kore, Zephyr, Charon]. 
              Also provide recommended speed (0.5 to 2.0) and pitch (0.5 to 2.0) settings to mimic it.
              Return JSON: { "recommendedBase": "VoiceName", "speed": 1.0, "pitch": 1.0, "analysis": "brief description" }`
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedBase: { type: Type.STRING },
              speed: { type: Type.NUMBER },
              pitch: { type: Type.NUMBER },
              analysis: { type: Type.STRING }
            },
            required: ["recommendedBase", "speed", "pitch"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      if (data.recommendedBase) {
        setSelectedBase(data.recommendedBase);
        setSettings(prev => ({
          ...prev,
          speed: data.speed || 1.0,
          pitch: data.pitch || 1.0
        }));
      }
      setUploadedBlob(blob);
      setStatus('idle');
    } catch (err) {
      console.error("Analysis failed", err);
      setUploadedBlob(blob); // Still allow if analysis fails
      setStatus('idle');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!cloneName.trim()) {
        setCloneName(file.name.split('.')[0]);
      }
      analyzeAudioSignature(file);
    }
  };

  const handleStartAttempt = () => {
    if (!cloneName.trim()) {
      setError('A name is required to log the clone.');
      return;
    }
    startRecording();
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setUploadedBlob(audioBlob);
        setStatus('idle');
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setStatus('recording');
      setRecordingTime(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (err) {
      setError('Stage mic access denied. Enable permissions in browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
    }
  };

  const handleFinalize = () => {
    if (!uploadedBlob) {
      setError('Neural sample missing. Record or upload a file.');
      return;
    }
    setStatus('processing');
    setTimeout(() => {
      setStatus('success');
      setTimeout(() => {
        onSuccess(cloneName, uploadedBlob, selectedBase, settings);
        onClose();
      }, 1500);
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl animate-in fade-in duration-500">
      <div className="bg-cinema-surface border border-cinema-border w-full max-w-2xl rounded-[3rem] overflow-hidden shadow-2xl relative">
        <div className="absolute inset-0 bg-gradient-to-br from-cinema-red/10 via-transparent to-transparent opacity-50" />
        
        <div className="p-10 md:p-14 space-y-10 relative z-10 max-h-[90vh] overflow-y-auto no-scrollbar">
          <div className="flex items-center justify-between border-b border-cinema-border/30 pb-8">
            <div>
              <h2 className="text-4xl font-black text-cinema-text italic uppercase tracking-tighter flex items-center gap-4">
                <div className="w-10 h-1.5 bg-cinema-gold" /> Neural Lab
              </h2>
              <p className="text-[10px] font-black text-cinema-muted uppercase tracking-[0.4em] mt-2">Voice Cloning & Matrix Alignment</p>
            </div>
            <button onClick={onClose} className="text-cinema-muted hover:text-cinema-text transition-all p-3 hover:bg-white/5 rounded-full active:scale-90">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
          </div>

          <div className="space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
               <div className="space-y-3">
                <label className="text-[11px] font-black text-cinema-muted uppercase tracking-widest block ml-4">Clone Identity</label>
                <input
                  type="text"
                  value={cloneName}
                  onChange={(e) => {
                    setCloneName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Master Narrator"
                  className={`w-full bg-black/40 border ${error ? 'border-cinema-red/50' : 'border-cinema-border'} rounded-[1.5rem] px-8 py-5 text-cinema-text font-black uppercase tracking-widest outline-none focus:border-cinema-gold transition-all placeholder:text-cinema-muted/30 text-sm`}
                  disabled={status === 'processing' || status === 'analyzing'}
                />
              </div>

              <div className="space-y-3">
                <label className="text-[11px] font-black text-cinema-muted uppercase tracking-widest block ml-4">Neural Blueprint Match</label>
                <div className="relative">
                  <select
                    value={selectedBase}
                    onChange={(e) => setSelectedBase(e.target.value)}
                    className="w-full bg-black/40 border border-cinema-border rounded-[1.5rem] px-8 py-5 text-cinema-text font-black uppercase tracking-widest outline-none focus:border-cinema-gold appearance-none transition-all text-sm cursor-pointer"
                    disabled={status === 'processing' || status === 'analyzing'}
                  >
                    {baseVoices.map(bv => (
                      <option key={bv.name} value={bv.name} className="bg-cinema-surface text-cinema-text">{bv.icon} {bv.label}</option>
                    ))}
                  </select>
                  <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-cinema-muted">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7"></path></svg>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-black/40 p-8 rounded-[2rem] border border-cinema-border space-y-8 shadow-inner">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                 <div className="space-y-4">
                   <div className="flex justify-between items-center">
                     <span className="text-[10px] font-black text-cinema-muted uppercase tracking-widest">Neural Pitch Map</span>
                     <span className="text-[11px] font-black text-cinema-gold tracking-tighter">{settings.pitch.toFixed(1)}x</span>
                   </div>
                   <input 
                     type="range" min="0.5" max="2.0" step="0.1" 
                     value={settings.pitch}
                     onChange={(e) => setSettings({...settings, pitch: parseFloat(e.target.value)})}
                     className="w-full accent-cinema-gold h-1.5 bg-cinema-border rounded-full appearance-none cursor-pointer"
                   />
                 </div>
                 <div className="space-y-4">
                   <div className="flex justify-between items-center">
                     <span className="text-[10px] font-black text-cinema-muted uppercase tracking-widest">Synthesis Speed</span>
                     <span className="text-[11px] font-black text-cinema-gold tracking-tighter">{settings.speed.toFixed(1)}x</span>
                   </div>
                   <input 
                     type="range" min="0.5" max="2.0" step="0.1" 
                     value={settings.speed}
                     onChange={(e) => setSettings({...settings, speed: parseFloat(e.target.value)})}
                     className="w-full accent-cinema-gold h-1.5 bg-cinema-border rounded-full appearance-none cursor-pointer"
                   />
                 </div>
               </div>
            </div>

            {error && (
              <div className="p-6 bg-cinema-red/10 border border-cinema-red/30 rounded-2xl text-cinema-red text-[11px] font-black uppercase tracking-widest animate-in slide-in-from-top-2 text-center backdrop-blur-md shadow-xl">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Record Option */}
              <div className={`bg-black/40 rounded-[2.5rem] p-8 flex flex-col items-center justify-center border transition-all duration-500 group ${status === 'recording' ? 'border-cinema-red shadow-[0_0_40px_rgba(239,68,68,0.2)]' : 'border-cinema-border hover:border-cinema-muted'} min-h-[240px] relative overflow-hidden`}>
                {status === 'recording' ? (
                  <div className="flex flex-col items-center gap-8 relative z-10">
                    <div className="flex items-center gap-6">
                      <div className="w-4 h-4 bg-cinema-red rounded-full animate-ping shadow-[0_0_20px_#ef4444]" />
                      <span className="text-5xl font-black text-cinema-text italic tracking-tighter">{recordingTime}S</span>
                    </div>
                    <button onClick={stopRecording} className="px-10 py-4 bg-cinema-text text-black font-black uppercase text-[10px] tracking-[0.2em] rounded-full hover:bg-white transition-all shadow-2xl active:scale-95">FINISH CAPTURE</button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-6 relative z-10">
                    <button onClick={handleStartAttempt} className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-500 ${!cloneName.trim() ? 'bg-cinema-surface opacity-30' : 'bg-cinema-red hover:bg-red-500 shadow-2xl shadow-cinema-red/30 hover:scale-110 active:scale-90'}`}>
                      <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd"></path></svg>
                    </button>
                    <div className="text-center">
                      <p className="text-[11px] text-cinema-text font-black uppercase tracking-[0.3em]">Live Capture</p>
                      <p className="text-[9px] text-cinema-muted font-bold uppercase tracking-widest mt-1">Direct Mic Input</p>
                    </div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-cinema-red/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
              </div>

              {/* Upload Option */}
              <div className={`bg-black/40 rounded-[2.5rem] p-8 flex flex-col items-center justify-center border transition-all duration-500 group ${status === 'analyzing' ? 'border-cinema-gold shadow-[0_0_40px_rgba(250,204,21,0.2)]' : 'border-cinema-border hover:border-cinema-muted'} min-h-[240px] relative overflow-hidden`}>
                {status === 'analyzing' ? (
                  <div className="flex flex-col items-center gap-6 relative z-10">
                    <div className="w-12 h-12 border-4 border-cinema-gold border-t-transparent rounded-full animate-spin shadow-2xl" />
                    <p className="text-[11px] font-black text-cinema-gold uppercase tracking-[0.3em] animate-pulse">Analyzing Waves...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-6 relative z-10">
                    <button onClick={() => fileInputRef.current?.click()} className="w-20 h-20 rounded-full bg-cinema-surface flex items-center justify-center text-cinema-text hover:bg-cinema-border transition-all duration-500 shadow-2xl hover:scale-110 active:scale-90">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                    </button>
                    <div className="text-center">
                      <p className="text-[11px] text-cinema-text font-black uppercase tracking-[0.3em]">Upload Waveform</p>
                      <p className="text-[9px] text-cinema-muted font-bold uppercase tracking-widest mt-1">WAV / MP3 / AAC</p>
                    </div>
                    <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-cinema-gold/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
              </div>
            </div>

            {uploadedBlob && status === 'idle' && (
              <div className="bg-green-500/10 border border-green-500/20 p-6 rounded-[1.5rem] flex items-center justify-between animate-in slide-in-from-bottom-4 backdrop-blur-md shadow-xl">
                <div className="flex items-center gap-4">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_#22c55e]" />
                  <span className="text-[11px] font-black text-green-500 uppercase tracking-[0.2em]">Neural Sample Synchronized</span>
                </div>
                <button onClick={() => setUploadedBlob(null)} className="text-green-500/50 hover:text-green-500 text-[10px] font-black uppercase tracking-widest transition-colors px-4 py-2 hover:bg-green-500/10 rounded-full">Discard</button>
              </div>
            )}

            {status === 'processing' ? (
              <div className="bg-cinema-red/20 border border-cinema-red/30 p-12 rounded-[2.5rem] flex flex-col items-center gap-6 animate-in zoom-in-95 backdrop-blur-xl shadow-2xl">
                <div className="w-14 h-14 border-4 border-cinema-red border-t-transparent rounded-full animate-spin shadow-2xl" />
                <p className="text-[12px] font-black text-cinema-red uppercase tracking-[0.4em] animate-pulse">Synthesizing Neural Map...</p>
              </div>
            ) : status === 'success' ? (
              <div className="bg-cinema-gold/20 border border-cinema-gold/30 p-12 rounded-[2.5rem] flex flex-col items-center gap-6 animate-in zoom-in-95 backdrop-blur-xl shadow-2xl">
                <div className="w-16 h-16 bg-cinema-gold rounded-full flex items-center justify-center text-black shadow-2xl shadow-cinema-gold/30">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7"></path></svg>
                </div>
                <p className="text-2xl font-black text-cinema-gold italic uppercase tracking-tighter">Clone Finalized</p>
              </div>
            ) : (
              <button
                onClick={handleFinalize}
                disabled={!uploadedBlob || !cloneName.trim() || status === 'analyzing'}
                className="w-full py-8 rounded-[2rem] bg-cinema-red text-white font-black text-xl tracking-[0.4em] hover:bg-red-500 shadow-2xl shadow-cinema-red/20 transition-all duration-500 disabled:opacity-20 disabled:grayscale active:scale-95 uppercase relative overflow-hidden group"
              >
                <span className="relative z-10">Log to Production</span>
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceCloneModal;

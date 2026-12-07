
import React, { useEffect, useState } from 'react';

const SplashScreen: React.FC = () => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Faster splash to improve perceived speed
    const timer = setTimeout(() => {
      setIsVisible(false);
    }, 1800);
    return () => clearTimeout(timer);
  }, []);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden animate-out fade-out duration-1000 fill-mode-forwards">
      <div className="absolute inset-0 bg-gradient-to-tr from-black via-slate-950 to-cinema-red/20 opacity-80" />
      <div className="relative z-10 flex flex-col items-center gap-16">
        <div className="relative w-32 h-32">
          <div className="absolute inset-0 border-2 border-cinema-red/10 rounded-full" />
          <div className="absolute inset-0 border-t-2 border-cinema-red rounded-full animate-spin duration-1000" />
          <div className="absolute inset-4 border-b-2 border-cinema-gold/30 rounded-full animate-spin-reverse duration-1500" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_20px_#fff] animate-ping" />
          </div>
        </div>
        <div className="flex flex-col items-center gap-4">
           <div className="h-1 w-64 bg-white/5 rounded-full overflow-hidden backdrop-blur-md">
             <div className="h-full bg-gradient-to-r from-cinema-red via-cinema-gold to-cinema-red animate-progress-load" />
           </div>
           <div className="flex flex-col items-center">
             <span className="text-[11px] font-black text-cinema-text uppercase tracking-[1.2em] animate-pulse italic">
               Directing Neural Engine
             </span>
             <span className="text-[8px] font-bold text-cinema-muted uppercase tracking-[0.8em] mt-2">
               MotiveAI Production
             </span>
           </div>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        .animate-spin-reverse {
          animation: spin-reverse linear infinite;
        }
        @keyframes progress-load {
          0% { width: 0%; transform: translateX(-100%); }
          50% { width: 80%; transform: translateX(0); }
          100% { width: 100%; transform: translateX(100%); }
        }
        .animate-progress-load {
          animation: progress-load 2s cubic-bezier(0.65, 0, 0.35, 1) infinite;
        }
      `}} />
    </div>
  );
};

export default SplashScreen;

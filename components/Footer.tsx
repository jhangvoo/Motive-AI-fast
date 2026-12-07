
import React from 'react';

interface FooterProps {
  setView: (view: 'main' | 'privacy' | 'terms' | 'about') => void;
}

const Footer: React.FC<FooterProps> = ({ setView }) => {
  return (
    <footer className="mt-auto border-t border-cinema-border bg-cinema-bg/40 backdrop-blur-xl py-20 px-6 relative overflow-hidden">
      <div className="absolute inset-0 animate-gold-shimmer opacity-10 pointer-events-none" />
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-12 relative z-10">
        <div className="flex flex-col items-center md:items-start gap-3">
          <span className="text-2xl font-outfit font-black tracking-tighter cinematic-text-gradient">
            MOTIVEAI
          </span>
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-cinema-muted">
            Neural Cinema Engine v4.5
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-10 text-[11px] font-black uppercase tracking-[0.3em]">
          <button onClick={() => setView('about')} className="text-cinema-muted hover:text-cinema-gold transition-all hover:tracking-[0.5em]">About</button>
          <button onClick={() => setView('privacy')} className="text-cinema-muted hover:text-cinema-gold transition-all hover:tracking-[0.5em]">Privacy</button>
          <button onClick={() => setView('terms')} className="text-cinema-muted hover:text-cinema-gold transition-all hover:tracking-[0.5em]">Terms</button>
          <a href="mailto:spacyia@outlook.com" className="text-cinema-muted hover:text-cinema-gold transition-all hover:tracking-[0.5em]">Contact</a>
        </div>

        <p className="text-[10px] font-bold text-cinema-muted/50 uppercase tracking-widest text-center md:text-right leading-relaxed">
          © {new Date().getFullYear()} MotiveAI Production. <br/>All Neural Weights Reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;

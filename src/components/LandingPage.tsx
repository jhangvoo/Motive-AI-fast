import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface LandingPageProps {
  onStart: () => void;
  onLogin: () => void;
  onContinueAsGuest: () => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onStart, onLogin, onContinueAsGuest }) => {
  const [activeModal, setActiveModal] = useState<'signin' | 'signup' | 'demo' | null>(null);

  const [toast, setToast] = useState<{ message: string, type: 'success' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const copyPrompt = () => {
    const promptText = document.getElementById('masterPrompt')?.textContent;
    if (promptText) {
      navigator.clipboard.writeText(promptText).then(() => {
        showToast('✅ Master Prompt Copied! Paste in Grok/Claude');
      });
    }
  };

  const generateDemo = () => {
    showToast('🎬 Demo: "Ek billi ki story" → Full cinematic kit generated!');
    setTimeout(() => setActiveModal(null), 1500);
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#fafbff] text-[#333] font-inter selection:bg-indigo-100 selection:text-indigo-900 overflow-x-hidden">
      {/* FIXED HEADER */}
      <header className="fixed top-5 right-5 z-[1000] bg-white/98 backdrop-blur-xl px-7 py-3.5 rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.12)] flex gap-3.5 items-center border border-white/20">
        <button 
          onClick={onLogin}
          className="text-[#64748b] border-2 border-[#e2e8f0] bg-white px-6 py-2.5 rounded-full font-semibold text-[15px] hover:bg-[#f8fafc] hover:border-[#cbd5e1] transition-all flex items-center gap-2 cursor-pointer"
        >
          <i className="fas fa-user"></i> Sign In
        </button>
        <button 
          onClick={onStart}
          className="bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white px-6 py-2.5 rounded-full font-semibold text-[15px] shadow-[0_8px_25px_rgba(99,102,241,0.4)] hover:translate-y-[-2px] hover:shadow-[0_12px_35px_rgba(99,102,241,0.5)] transition-all flex items-center gap-2 cursor-pointer"
        >
          <i className="fas fa-magic"></i> Free Trial
        </button>
      </header>

      {/* HERO SECTION */}
      <section className="h-screen flex flex-col justify-center items-center text-center px-6 relative overflow-hidden bg-gradient-to-br from-[#1e1b4b] via-[#2d1b69] to-[#1e40af] text-white">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="z-10"
        >
          <h1 className="text-5xl md:text-8xl font-bold mb-6 tracking-tight leading-none">
            AI Story to<br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-500">Cinematic Film</span>
          </h1>
          <p className="text-lg md:text-2xl max-w-2xl mx-auto mb-12 opacity-95 font-light leading-relaxed">
            Transform 1-line ideas into complete 10-scene production kits. <br className="hidden md:block"/>
            Prompts + Voiceover ready for all platforms.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button 
              onClick={onContinueAsGuest}
              className="bg-gradient-to-r from-[#f59e0b] to-[#eab308] text-white px-12 py-5 rounded-full text-xl font-bold shadow-[0_16px_40px_rgba(245,158,11,0.4)] hover:translate-y-[-4px] hover:shadow-[0_24px_60px_rgba(245,158,11,0.6)] transition-all cursor-pointer"
            >
              🎬 Continue as Guest
            </button>
            <button 
              onClick={onStart}
              className="bg-white/10 backdrop-blur-md text-white border border-white/20 px-12 py-5 rounded-full text-xl font-bold hover:bg-white/20 transition-all cursor-pointer"
            >
              🔐 Sync with Google
            </button>
          </div>
        </motion.div>
      </section>

      {/* FEATURES SECTION */}
      <section className="py-32 px-6 max-w-7xl mx-auto">
        <h2 className="text-center text-4xl md:text-6xl font-bold mb-5 tracking-tight bg-gradient-to-r from-[#1e293b] to-[#334155] bg-clip-text text-transparent">
          Complete Production Toolkit
        </h2>
        <p className="text-center text-xl text-[#64748b] max-w-2xl mx-auto mb-20 leading-relaxed">
          Professional cinematic content for creators, marketers & storytellers
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
          {[
            { icon: "lock", title: "Character Lock", desc: "Same face & style across 10 scenes automatically" },
            { icon: "route", title: "10-Scene Arc", desc: "Perfect story structure guaranteed" },
            { icon: "copy", title: "AI Prompts", desc: "Copy-paste for Midjourney/Runway" },
            { icon: "microphone-alt", title: "Voiceover", desc: "Urdu/English scripts ready" },
            { icon: "palette", title: "15 Styles", desc: "Horror/Cyberpunk/Golden Hour" },
            { icon: "mobile-alt", title: "Reels Ready", desc: "9:16 viral format" }
          ].map((f, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              whileHover={{ y: -12 }}
              onClick={() => scrollToSection('prompt-section')}
              className="bg-white p-12 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.08)] text-center border border-white/80 relative overflow-hidden group transition-all duration-400 cursor-pointer"
            >
              <div className="w-24 h-24 bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-white rounded-full flex items-center justify-center text-5xl mx-auto mb-6 shadow-[0_12px_30px_rgba(99,102,241,0.3)]">
                <i className={`fas fa-${f.icon}`}></i>
              </div>
              <h3 className="text-2xl font-semibold mb-4 text-[#1e293b]">{f.title}</h3>
              <p className="text-[#64748b] leading-relaxed text-lg">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* DEMO SECTION */}
      <section id="demo-section" className="py-32 px-6 bg-gradient-to-br from-[#f8fafc] to-[#e2e8f0] text-center">
        <h2 className="text-4xl md:text-6xl font-bold mb-5 text-[#1e293b]">Real Results</h2>
        <p className="text-xl text-[#475569] mb-16 leading-relaxed">
          "Ek billi ki akeli zindagi" → Professional film kit
        </p>
        <div 
          onClick={() => setActiveModal('demo')}
          className="w-full max-w-4xl aspect-video bg-gradient-to-br from-[#1e293b] to-[#334155] rounded-3xl relative shadow-[0_32px_80px_rgba(0,0,0,0.2)] border border-white/10 group cursor-pointer overflow-hidden mx-auto flex items-center justify-center"
        >
          <span className="text-white text-2xl md:text-4xl font-medium drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
            ▶ Watch AI Demo
          </span>
        </div>
      </section>

      {/* MASTER PROMPT SECTION */}
      <section id="prompt-section" className="bg-[#0f172a] py-32 px-6 text-[#f1f5f9] relative">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-center text-4xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] bg-clip-text text-transparent">
            🎯 Copy-Paste Generator
          </h2>
          <p className="text-center text-xl mb-16 text-[#cbd5e1] leading-relaxed">
            Paste into Grok/Claude → Instant film kit
          </p>
          
          <div className="bg-[#1e293b] border-2 border-[#334155] rounded-3xl p-10 shadow-[0_24px_60px_rgba(0,0,0,0.3)] relative overflow-hidden">
            <div className="bg-[#0f172a] rounded-2xl p-8 border border-[#334155] font-mono text-sm md:text-base leading-relaxed text-[#e2e8f0] overflow-x-auto max-h-[500px] whitespace-pre-wrap">
              <div id="masterPrompt">
{`You are CINEMATIC AI - director + prompt engineer.

STORY: [PASTE YOUR STORY HERE]
STYLE: GOLDEN HOUR
LENGTH: 60s
PLATFORM: Reels

OUTPUT:
CHARACTER LOCK: "[exact description]"
STYLE: amber grade, 85mm, fine grain
SCENE 01: IMAGE/VIDEO/AUDIO/FEEL
[...10 scenes]
VOICEOVER SCRIPT: 10 paragraphs

RULES: LOCK everywhere | Emotional arc | Self-contained
GENERATE NOW`}
              </div>
            </div>
            <button 
              onClick={copyPrompt}
              className="bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] text-white px-10 py-4 rounded-full font-bold text-lg shadow-[0_12px_30px_rgba(245,158,11,0.4)] hover:translate-y-[-3px] hover:shadow-[0_20px_45px_rgba(245,158,11,0.6)] transition-all mx-auto block mt-8 cursor-pointer"
            >
              📋 Copy & Generate
            </button>
          </div>
        </div>
      </section>

      {/* MODALS */}
      <AnimatePresence>
        {activeModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2000] bg-black/80 flex items-center justify-center p-6"
            onClick={() => setActiveModal(null)}
          >
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              className="bg-white rounded-3xl p-10 w-full max-w-lg relative"
              onClick={e => e.stopPropagation()}
            >
              <button 
                onClick={() => setActiveModal(null)}
                className="absolute right-6 top-6 text-2xl text-[#64748b] hover:text-[#1e293b] cursor-pointer"
              >
                &times;
              </button>
              
              {activeModal === 'signin' && (
                <div className="space-y-6">
                  <div className="text-center">
                    <h2 className="text-3xl font-bold text-[#1e293b]">Sign In</h2>
                    <p className="text-sm text-[#64748b] mt-2">Unlock archives & premium voices</p>
                  </div>
                  <div className="space-y-4">
                    <button onClick={onLogin} className="w-full bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white p-4 rounded-xl font-bold text-lg shadow-lg hover:translate-y-[-2px] transition-all cursor-pointer flex items-center justify-center gap-3">
                      <i className="fab fa-google"></i> Continue with Google
                    </button>
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
                      <div className="relative flex justify-center text-sm"><span className="px-4 bg-white text-gray-500 uppercase tracking-widest text-[10px] font-black">Or</span></div>
                    </div>
                    <button onClick={onContinueAsGuest} className="w-full bg-slate-100 text-slate-700 p-4 rounded-xl font-bold text-lg hover:bg-slate-200 transition-all cursor-pointer">
                      Enter as Guest
                    </button>
                  </div>
                </div>
              )}

              {activeModal === 'signup' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-bold text-[#1e293b]">Start Free Trial</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="block font-medium text-[#374151]">Email</label>
                      <input type="email" placeholder="your@email.com" className="w-full p-4 border-2 border-[#e5e7eb] rounded-xl focus:border-[#6366f1] outline-none transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="block font-medium text-[#374151]">Password</label>
                      <input type="password" placeholder="••••••••" className="w-full p-4 border-2 border-[#e5e7eb] rounded-xl focus:border-[#6366f1] outline-none transition-all" />
                    </div>
                    <button onClick={onStart} className="w-full bg-gradient-to-r from-[#6366f1] to-[#8b5cf6] text-white p-4 rounded-xl font-bold text-lg shadow-lg hover:translate-y-[-2px] transition-all cursor-pointer">
                      Create Account
                    </button>
                    <p className="text-center text-[#64748b] text-sm">No card required. Cancel anytime.</p>
                  </div>
                </div>
              )}

              {activeModal === 'demo' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-bold text-[#1e293b]">Live Demo</h2>
                  <div className="space-y-4">
                    <p className="text-[#64748b]">Paste your story to see the magic:</p>
                    <input type="text" placeholder="Ek billi ki story..." className="w-full p-4 border-2 border-[#e5e7eb] rounded-xl outline-none" />
                    <button 
                      onClick={generateDemo}
                      className="w-full bg-gradient-to-r from-[#f59e0b] to-[#eab308] text-white p-4 rounded-xl font-bold text-lg shadow-lg hover:translate-y-[-2px] transition-all cursor-pointer"
                    >
                      🎬 Generate Kit
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOAST NOTIFICATION */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[3000] bg-[#1e293b] text-white px-8 py-4 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-3 font-medium"
          >
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* FOOTER */}
      <footer className="bg-gradient-to-b from-[#0f172a] to-[#1e1b4b] text-[#cbd5e1] py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
            <div className="space-y-6">
              <div className="text-4xl font-bold bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] bg-clip-text text-transparent">
                Cinematic AI
              </div>
              <p className="text-[#94a3b8] leading-relaxed">
                AI-powered cinematic production for creators, marketers & storytellers. Transform ideas into viral video content.
              </p>
              <div className="flex gap-4">
                {['instagram', 'tiktok', 'youtube', 'linkedin'].map(s => (
                  <a key={s} href={`https://${s}.com`} target="_blank" rel="noreferrer" className="w-11 h-11 bg-white/10 rounded-xl flex items-center justify-center text-xl hover:text-[#f59e0b] hover:bg-[#f59e0b]/15 hover:translate-y-[-2px] transition-all">
                    <i className={`fab fa-${s}`}></i>
                  </a>
                ))}
              </div>
            </div>
            
            <div>
              <h4 className="text-xl font-semibold text-[#f1f5f9] mb-6">Product</h4>
              <ul className="space-y-3">
                {['AI Prompt Generator', 'Video Styles', 'Voiceover Scripts', 'Reels Templates'].map(l => (
                  <li key={l}><button onClick={onStart} className="hover:text-[#f59e0b] transition-colors cursor-pointer">{l}</button></li>
                ))}
              </ul>
            </div>
            
            <div>
              <h4 className="text-xl font-semibold text-[#f1f5f9] mb-6">Company</h4>
              <ul className="space-y-3">
                {['About', 'Pricing', 'Blog', 'Contact'].map(l => (
                  <li key={l}><button onClick={onStart} className="hover:text-[#f59e0b] transition-colors cursor-pointer">{l}</button></li>
                ))}
              </ul>
            </div>
            
            <div>
              <h4 className="text-xl font-semibold text-[#f1f5f9] mb-6">Support</h4>
              <ul className="space-y-3">
                {['Help Center', 'API Docs', 'Status', 'Privacy Policy'].map(l => (
                  <li key={l}><button onClick={onStart} className="hover:text-[#f59e0b] transition-colors cursor-pointer">{l}</button></li>
                ))}
              </ul>
            </div>
          </div>
          
          <div className="pt-10 border-t border-white/10 text-center text-[#64748b]">
            <p>&copy; 2026 Cinematic AI Inc. All rights reserved. | Made for creators worldwide</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;

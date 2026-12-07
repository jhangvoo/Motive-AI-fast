
import React from 'react';
import Logo from './Logo';
import { useFirebase } from '../App';

interface NavbarProps {
  activeTab: 'home' | 'library';
  setActiveTab: (tab: 'home' | 'library') => void;
}

const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  const { user, isGuest, login, logout } = useFirebase();

  return (
    <nav className="sticky top-0 z-50 bg-cinema-bg/80 backdrop-blur-xl border-b border-cinema-border px-6 py-5">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4 cursor-pointer group" onClick={() => setActiveTab('home')}>
          <Logo className="w-10 h-10 transition-all duration-700 group-hover:scale-110 group-hover:rotate-[360deg]" />
          <span className="text-2xl font-outfit font-black tracking-tighter cinematic-text-gradient">
            MOTIVEAI
          </span>
        </div>
        
        <div className="hidden md:flex items-center gap-10 text-[11px] font-black uppercase tracking-[0.3em] text-cinema-muted">
          <button 
            onClick={() => setActiveTab('home')}
            className={`hover:text-white transition-all relative py-1 group ${activeTab === 'home' ? 'text-cinema-red' : ''}`}
          >
            Studio
            <div className={`absolute -bottom-1 left-0 h-0.5 bg-cinema-red transition-all duration-500 ${activeTab === 'home' ? 'w-full shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'w-0 group-hover:w-full opacity-50'}`} />
          </button>
          <button 
            onClick={() => setActiveTab('library')}
            className={`hover:text-white transition-all relative py-1 group ${activeTab === 'library' ? 'text-cinema-red' : ''}`}
          >
            Library
            <div className={`absolute -bottom-1 left-0 h-0.5 bg-cinema-red transition-all duration-500 ${activeTab === 'library' ? 'w-full shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'w-0 group-hover:w-full opacity-50'}`} />
          </button>
        </div>

        <div className="flex items-center gap-6">
          {user ? (
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-[10px] font-black text-cinema-text uppercase tracking-widest">{user.displayName}</span>
                <button onClick={logout} className="text-[8px] font-black text-cinema-red uppercase tracking-widest hover:text-white transition-colors">Sign Out</button>
              </div>
              <img src={user.photoURL || ''} className="w-10 h-10 rounded-full border border-cinema-border shadow-2xl" alt="Profile" referrerPolicy="no-referrer" />
            </div>
          ) : isGuest && (
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-[10px] font-black text-cinema-gold uppercase tracking-widest">Guest Voyager</span>
                <span className="text-[8px] font-bold text-cinema-muted uppercase tracking-widest">Limited Mode</span>
              </div>
              <button 
                onClick={login}
                className="px-6 py-2.5 bg-cinema-gold text-black rounded-full text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-[0_0_20px_rgba(250,204,21,0.3)] shadow-cinema-gold/40"
              >
                Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

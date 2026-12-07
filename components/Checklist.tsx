
import React, { useState } from 'react';

interface ChecklistItemProps {
  label: string;
  isComplete: boolean;
  isSelected: boolean;
  onClick: () => void;
}

const ChecklistItem: React.FC<ChecklistItemProps> = ({ label, isComplete, isSelected, onClick }) => {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`w-full flex items-center gap-4 px-5 py-4 transition-all duration-300 group relative overflow-hidden cursor-pointer ${
        isSelected 
          ? 'bg-cinema-gold text-black shadow-xl' 
          : 'bg-transparent text-cinema-text hover:bg-cinema-border/30'
      }`}
    >
      <div className="relative shrink-0">
        <div className={`w-6 h-6 rounded-full border-2 transition-all duration-500 flex items-center justify-center ${
          isComplete 
            ? (isSelected ? 'bg-black border-black' : 'bg-cinema-red border-cinema-red shadow-lg shadow-cinema-red/20') 
            : 'border-cinema-border bg-black/40'
        }`}>
          {isComplete && (
            <svg 
              className={`w-3.5 h-3.5 ${isSelected ? 'text-cinema-gold' : 'text-white'}`} 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="4" 
              strokeLinecap="round" 
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </div>
      </div>
      
      <div className="flex flex-col items-start">
        <span className={`text-[11px] font-black uppercase tracking-widest transition-all duration-300 ${
          isSelected ? 'italic' : isComplete ? 'text-cinema-text' : 'text-cinema-muted'
        }`}>
          {label}
        </span>
        <span className={`text-[8px] font-bold uppercase tracking-widest ${isSelected ? 'text-black/60' : 'text-cinema-muted'}`}>
          {isComplete ? 'Finalized' : 'Pending'}
        </span>
      </div>
      
      {isSelected && (
        <div className="absolute right-4 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-black animate-ping" />
      )}
    </button>
  );
};

interface ChecklistProps {
  steps: {
    script: boolean;
    voice: boolean;
    visual: boolean;
    motion: boolean;
  };
  selectedStep: string;
  onSelectStep: (step: string) => void;
}

const Checklist: React.FC<ChecklistProps> = ({ steps, selectedStep, onSelectStep }) => {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <div className="bg-cinema-surface/50 border border-cinema-border rounded-[2rem] overflow-hidden shadow-2xl backdrop-blur-xl">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-6 py-5 bg-black/40 group border-b border-cinema-border"
      >
        <h4 className={`text-[11px] font-black uppercase tracking-[0.4em] italic transition-colors ${selectedStep === 'Production Status' ? 'text-cinema-gold' : 'text-cinema-muted'}`}>
          Production Status
        </h4>
        <div className={`transition-transform duration-500 ${isOpen ? 'rotate-180' : 'rotate-0'}`}>
          <svg className="w-4 h-4 text-cinema-muted group-hover:text-cinema-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      <div className={`transition-all duration-500 overflow-hidden ${isOpen ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'}`}>
        <ChecklistItem 
          label="Narrative Drafted" 
          isComplete={steps.script} 
          isSelected={selectedStep === 'Narrative Drafted'}
          onClick={() => onSelectStep('Narrative Drafted')}
        />
        <ChecklistItem 
          label="Neural Voice Synced" 
          isComplete={steps.voice} 
          isSelected={selectedStep === 'Neural Voice Synced'}
          onClick={() => onSelectStep('Neural Voice Synced')}
        />
        <ChecklistItem 
          label="Neural Parody Rendered" 
          isComplete={steps.visual} 
          isSelected={selectedStep === 'Neural Parody Rendered'}
          onClick={() => onSelectStep('Neural Parody Rendered')}
        />
        <ChecklistItem 
          label="Motion Design" 
          isComplete={steps.motion} 
          isSelected={selectedStep === 'Motion Design'}
          onClick={() => onSelectStep('Motion Design')}
        />
      </div>
    </div>
  );
};

export default Checklist;

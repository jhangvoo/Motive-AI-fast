
import React from 'react';

interface AudioWaveformProps {
  isPlaying: boolean;
  speed?: number;
  isPaused?: boolean;
}

const AudioWaveform: React.FC<AudioWaveformProps> = ({ isPlaying, speed = 1, isPaused = false }) => {
  const bars = Array.from({ length: 32 });
  const duration = 0.6 / speed;
  
  return (
    <div className="flex items-center justify-center gap-1 h-16 w-full bg-black/40 rounded-2xl border border-cinema-border/30 px-6 backdrop-blur-sm overflow-hidden relative group">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cinema-red/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
      {bars.map((_, i) => (
        <div
          key={i}
          className={`w-1.5 rounded-full transition-all duration-500 ${
            isPlaying ? 'bg-gradient-to-t from-cinema-red to-orange-500 animate-waveform-pulse' : 'h-2 bg-cinema-border/50'
          }`}
          style={{
            height: isPlaying ? `${30 + Math.random() * 70}%` : '8px',
            animationDelay: `${i * 0.04}s`,
            animationDuration: `${duration}s`,
            animationPlayState: isPaused ? 'paused' : 'running',
            boxShadow: isPlaying ? '0 0 15px rgba(239, 68, 68, 0.3)' : 'none'
          } as React.CSSProperties}
        />
      ))}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes waveform-pulse {
          0%, 100% { transform: scaleY(1); opacity: 0.7; }
          50% { transform: scaleY(1.5); opacity: 1; }
        }
        .animate-waveform-pulse {
          animation-name: waveform-pulse;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
      `}} />
    </div>
  );
};

export default AudioWaveform;

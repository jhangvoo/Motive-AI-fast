
import React from 'react';

interface LogoProps {
  className?: string;
}

const Logo: React.FC<LogoProps> = ({ className = "w-10 h-10" }) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg 
        viewBox="0 0 100 100" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_0_12px_rgba(239,68,68,0.6)]"
      >
        {/* Outer Ring / Film Strip Circle */}
        <circle 
          cx="50" 
          cy="50" 
          r="46" 
          stroke="url(#cinematic_grad)" 
          strokeWidth="1.5" 
          strokeDasharray="10 4"
        >
          <animateTransform 
            attributeName="transform" 
            type="rotate" 
            from="0 50 50" 
            to="360 50 50" 
            dur="20s" 
            repeatCount="indefinite" 
          />
        </circle>

        {/* Gold Accent Ring */}
        <circle 
          cx="50" 
          cy="50" 
          r="40" 
          stroke="#FACC15" 
          strokeWidth="0.5" 
          strokeDasharray="1 8"
          opacity="0.3"
        >
          <animateTransform 
            attributeName="transform" 
            type="rotate" 
            from="360 50 50" 
            to="0 50 50" 
            dur="30s" 
            repeatCount="indefinite" 
          />
        </circle>
        
        {/* Central "M" + Film Motif */}
        <path 
          d="M30 70V30L50 50L70 30V70" 
          stroke="white" 
          strokeWidth="7" 
          strokeLinecap="round" 
          strokeLinejoin="round"
          className="drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]"
        />
        
        {/* Neural Node / AI Spark */}
        <circle cx="50" cy="50" r="4" fill="#EF4444">
          <animate 
            attributeName="r" 
            values="4;6;4" 
            dur="2s" 
            repeatCount="indefinite" 
          />
          <animate 
            attributeName="opacity" 
            values="1;0.5;1" 
            dur="2s" 
            repeatCount="indefinite" 
          />
        </circle>

        <defs>
          <linearGradient id="cinematic_grad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="#EF4444" />
            <stop offset="1" stopColor="#F97316" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

export default Logo;

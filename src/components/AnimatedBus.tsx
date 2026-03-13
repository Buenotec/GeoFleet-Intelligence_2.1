import React from 'react';
import { motion } from 'motion/react';

const AnimatedBus: React.FC<{ color?: string }> = ({ color = '#008a5e' }) => {
  return (
    <div className="relative w-20 h-12 flex items-center justify-center overflow-hidden">
      <motion.svg
        viewBox="0 0 100 60"
        className="w-full h-full drop-shadow-md"
        initial={{ x: -10 }}
        animate={{ 
          x: [0, 3, 0],
          y: [0, -1.5, 0]
        }}
        transition={{ 
          duration: 1.5, 
          repeat: Infinity, 
          ease: "easeInOut" 
        }}
      >
        {/* Bus Body - More detailed */}
        <rect x="5" y="15" width="85" height="32" rx="6" fill={color} />
        <rect x="5" y="35" width="85" height="12" rx="2" fill="#1e293b" opacity="0.2" />
        
        {/* Windows with better styling */}
        <rect x="12" y="19" width="14" height="10" rx="2" fill="#f8fafc" opacity="0.4" />
        <rect x="30" y="19" width="14" height="10" rx="2" fill="#f8fafc" opacity="0.4" />
        <rect x="48" y="19" width="14" height="10" rx="2" fill="#f8fafc" opacity="0.4" />
        <rect x="66" y="19" width="14" height="10" rx="2" fill="#f8fafc" opacity="0.4" />
        
        {/* Front Window */}
        <path d="M82 19 L90 19 L90 32 L82 32 Z" fill="#f8fafc" opacity="0.6" />
        
        {/* Wheels with rotation and bounce */}
        <motion.g
          animate={{ y: [0, 0.5, 0] }}
          transition={{ duration: 0.2, repeat: Infinity }}
        >
          <motion.circle 
            cx="25" cy="47" r="7" fill="#0f172a" 
            animate={{ rotate: 360 }}
            transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          />
          <circle cx="25" cy="47" r="3" fill="#64748b" />
          
          <motion.circle 
            cx="70" cy="47" r="7" fill="#0f172a" 
            animate={{ rotate: 360 }}
            transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          />
          <circle cx="70" cy="47" r="3" fill="#64748b" />
        </motion.g>
        
        {/* Headlight with glow */}
        <motion.circle 
          cx="92" cy="38" r="2.5" fill="#fbbf24"
          animate={{ 
            opacity: [0.5, 1, 0.5],
            scale: [1, 1.2, 1]
          }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      </motion.svg>
      
      {/* Road line with speed effect */}
      <div className="absolute bottom-1 left-0 w-full h-[2px] bg-slate-100 rounded-full">
        <motion.div 
          className="w-8 h-full bg-slate-300 rounded-full"
          animate={{ x: [-20, 100] }}
          transition={{ duration: 0.5, repeat: Infinity, ease: "linear" }}
        />
      </div>
    </div>
  );
};

export default AnimatedBus;

import React from 'react';
import { Navigation } from 'lucide-react';

export const CompassScaleOverlay: React.FC = () => {
  return (
    <div className="absolute bottom-32 left-6 z-20 pointer-events-none hidden lg:flex flex-col gap-2">
      {/* 3D Compass Rose / North Indicator */}
      <div className="pill flex items-center gap-2.5 pointer-events-auto">
        <div className="w-6 h-6 rounded-full border border-white/20 flex items-center justify-center relative bg-black/60">
          <Navigation className="w-3.5 h-3.5 text-amber-400 -rotate-45" />
          <span className="absolute -top-1.5 text-[7px] font-bold text-amber-400">N</span>
        </div>
        <div className="text-left font-mono">
          <span className="text-[9px] text-white/50 uppercase tracking-wider block">Orientation</span>
          <span className="text-[10px] text-white font-bold">32° NNE Axis</span>
        </div>
      </div>

      {/* Metric Scale Bar */}
      <div className="pill px-3 py-2 pointer-events-auto">
        <div className="flex items-center justify-between text-[8px] font-mono text-white/50 mb-1">
          <span>0m</span>
          <span>50m</span>
          <span>100m</span>
        </div>
        <div className="h-1 w-24 bg-white/20 rounded-none overflow-hidden flex">
          <div className="w-1/2 bg-amber-400" />
          <div className="w-1/2 bg-white/40" />
        </div>
        <span className="text-[8px] text-white/40 block mt-1 font-mono uppercase tracking-wider">
          1:1 Scale Precision
        </span>
      </div>
    </div>
  );
};

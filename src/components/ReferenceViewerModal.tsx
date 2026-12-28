import React, { useState } from 'react';
import { REFERENCE_FRAMES } from '../data/campusData';
import { X, ExternalLink, CheckCircle, Info, Layers, Eye } from 'lucide-react';

interface ReferenceViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReferenceViewerModal: React.FC<ReferenceViewerModalProps> = ({ isOpen, onClose }) => {
  const [selectedFrame, setSelectedFrame] = useState(REFERENCE_FRAMES[0]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Campus aerial view notes
              </h2>
              <p className="text-xs text-slate-400">
                12 written descriptions · Drone photographs unavailable
              </p>
            </div>
          </div>
          <button
            aria-label="Close notes" onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Frame Selector Thumbnails (Left/Top) */}
          <div className="lg:col-span-4 space-y-2 max-h-[60vh] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
              Select Reference Angle:
            </h3>
            {REFERENCE_FRAMES.map((f) => {
              const isSelected = selectedFrame.id === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setSelectedFrame(f)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-sky-500/15 border-sky-500/60 text-white shadow-md shadow-sky-500/10'
                      : 'bg-slate-800/40 hover:bg-slate-800 border-slate-700/50 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{f.name.split(':')[0]}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                      {f.angle.split(' ')[0]}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    {f.name.split(':')[1]?.trim()}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detailed Selected Frame Analysis (Right) */}
          <div className="lg:col-span-8 bg-slate-800/40 rounded-2xl border border-slate-700/60 p-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-400 text-[10px] font-bold border border-teal-500/20">
                    {selectedFrame.angle}
                  </span>
                  <span className="text-xs text-slate-400">Reconstruction Source</span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  {selectedFrame.name}
                </h3>
              </div>

              {/* Architectural Breakdown Card */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-700/70 space-y-2.5">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-sky-400" /> Perspective Photogrammetric Reading
                </span>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedFrame.description}
                </p>
              </div>

              {/* Features Reconstructed into the 3D Model */}
              <div>
                <span className="text-xs font-semibold text-slate-200 block mb-2">
                  Model features
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedFrame.features.map((feat, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/50 text-xs text-slate-200"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Note */}
            <div className="mt-6 pt-4 border-t border-slate-700/60 flex items-center justify-between text-xs text-slate-400">
              <span>PBR VITS · Campus model</span>
              <button
                aria-label="Close notes" onClick={onClose}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl transition-all"
              >
                Return to 3D Campus View
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

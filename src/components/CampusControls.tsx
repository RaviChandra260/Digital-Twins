import React from 'react';
import { CameraPreset, CameraPresetId, LightingMode, WeatherEffect } from '../types/campus';
import { CAMERA_PRESETS } from '../data/campusData';
import {
  Sun,
  Sunset,
  Moon,
  Layers,
  Zap,
  Camera,
  Compass,
  Box,
  Eye,
  RotateCcw,
  Sparkles,
  Images,
  Users,
  Activity,
  CloudRain,
  CloudFog,
  CloudSun
} from 'lucide-react';

interface CampusControlsProps {
  activePreset: CameraPreset;
  onSelectPreset: (preset: CameraPreset) => void;
  lightingMode: LightingMode;
  onSelectLighting: (mode: LightingMode) => void;
  weatherEffect: WeatherEffect;
  onSelectWeather: (weather: WeatherEffect) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showSolarHeatmap: boolean;
  onToggleSolarHeatmap: () => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  isOrtho: boolean;
  onToggleOrtho: () => void;
  showPedestrianFlow: boolean;
  onTogglePedestrianFlow: () => void;
  onOpenDashboard: () => void;
  onTakeScreenshot: () => void;
  onOpenReferences: () => void;
}

export const CampusControls: React.FC<CampusControlsProps> = ({
  activePreset,
  onSelectPreset,
  lightingMode,
  onSelectLighting,
  weatherEffect,
  onSelectWeather,
  showLabels,
  onToggleLabels,
  showSolarHeatmap,
  onToggleSolarHeatmap,
  wireframe,
  onToggleWireframe,
  isOrtho,
  onToggleOrtho,
  showPedestrianFlow,
  onTogglePedestrianFlow,
  onOpenDashboard,
  onTakeScreenshot,
  onOpenReferences,
}) => {
  return (
    <>
      {/* Top Floating Control Bar */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
        {/* Brand & Digital Twin Status */}
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl px-4 py-2.5 shadow-xl pointer-events-auto flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-red-600 to-rose-700 flex items-center justify-center text-white font-black text-sm shadow-md shadow-red-900/50">
            VITS
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white tracking-wide">
                PBR VITS Campus Digital Twin
              </h1>
              <span className="bg-teal-500/20 text-teal-300 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-teal-500/30">
                Photogrammetry 3D
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Kavali, AP • 1:1 Reconstructed Architectural Geometry
            </p>
          </div>
        </div>

        {/* Center Live Telemetry Ticker (Clickable to open dashboard) */}
        <div
          onClick={onOpenDashboard}
          className="hidden xl:flex items-center gap-3.5 bg-slate-900/90 hover:bg-slate-800/95 border border-slate-700/80 rounded-xl px-4 py-2 shadow-xl backdrop-blur-md pointer-events-auto cursor-pointer transition-all hover:scale-[1.02] group"
          title="Click to Open Real-Time Campus Monitoring Dashboard & BMS"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-semibold text-white group-hover:text-teal-300 transition-colors">Live Monitoring</span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 text-xs text-amber-400 font-mono">
            <Zap className="w-3.5 h-3.5" />
            <span>392 kW Solar</span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 text-xs text-sky-400 font-mono">
            <Users className="w-3.5 h-3.5" />
            <span>2,640 Students</span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-center gap-1 text-xs text-emerald-400 font-mono">
            <Activity className="w-3.5 h-3.5" />
            <span>AQI 34 (Good)</span>
          </div>
        </div>

        {/* Top Right Quick Actions */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Live Monitoring Dashboard Button */}
          <button
            onClick={onOpenDashboard}
            className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-teal-500/20 to-emerald-500/20 hover:from-teal-500/30 hover:to-emerald-500/30 text-teal-300 hover:text-white text-xs font-semibold rounded-xl border border-teal-500/40 shadow-lg shadow-teal-950/40 backdrop-blur-md transition-all active:scale-95"
            title="Open Real-Time Campus Monitoring Dashboard & BMS"
          >
            <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Dashboard</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          </button>

          {/* Reference Frames Button */}
          <button
            onClick={onOpenReferences}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs font-medium rounded-xl border border-slate-700/80 shadow-lg backdrop-blur-md transition-all active:scale-95"
            title="Inspect 12 Drone Reference Frames"
          >
            <Images className="w-4 h-4 text-sky-400" />
            <span className="hidden sm:inline">Reference Frames (12)</span>
          </button>

          {/* Screenshot Render Download */}
          <button
            onClick={onTakeScreenshot}
            className="flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-rose-900/30 backdrop-blur-md transition-all active:scale-95"
            title="Export Clean 4K/UHD Digital Twin Snapshot"
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline">Export 3D Render</span>
          </button>
        </div>
      </div>

      {/* Bottom Floating Architectural Workstation Dock */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-full max-w-4xl px-4 pointer-events-none z-20">
        <div className="bg-slate-900/92 backdrop-blur-xl border border-slate-700/90 rounded-2xl p-2.5 shadow-2xl pointer-events-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Camera View Angle Presets */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1 md:pb-0 scrollbar-none">
            <span className="text-[10px] uppercase font-bold text-slate-400 px-2 tracking-wider shrink-0 flex items-center gap-1">
              <Eye className="w-3 h-3 text-teal-400" /> Views:
            </span>
            {CAMERA_PRESETS.map((p) => {
              const active = activePreset.id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onSelectPreset(p)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                    active
                      ? 'bg-teal-500 text-slate-950 font-bold shadow-md shadow-teal-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                  title={p.description}
                >
                  {p.label.split('(')[0].trim()}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-[1px] bg-slate-700 hidden md:block" />

          {/* Right Toolbar: Lighting, Projection, Layers */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Lighting Mode Selector */}
            <div className="flex items-center bg-slate-800/90 rounded-lg p-0.5 border border-slate-700/70">
              <button
                onClick={() => onSelectLighting('daylight')}
                className={`p-1.5 rounded-md transition-colors ${
                  lightingMode === 'daylight'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Natural Daylight (High-Noon Sun • Street Lights OFF)"
              >
                <Sun className="w-4 h-4" />
              </button>
              <button
                onClick={() => onSelectLighting('goldenHour')}
                className={`p-1.5 rounded-md transition-colors ${
                  lightingMode === 'goldenHour'
                    ? 'bg-orange-500/20 text-orange-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Dusk Mode (Sunset Glow • Street Lights Turn ON)"
              >
                <Sunset className="w-4 h-4" />
              </button>
              <button
                onClick={() => onSelectLighting('duskNight')}
                className={`p-1.5 rounded-md transition-colors ${
                  lightingMode === 'duskNight'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Dark Mode / Night Twin (Street Lights Turn ON • Facade Neon)"
              >
                <Moon className="w-4 h-4" />
              </button>
            </div>

            {/* Weather Mode Selector (Clear, Light Rain, Fog) */}
            <div className="flex items-center bg-slate-800/90 rounded-lg p-0.5 border border-slate-700/70">
              <button
                onClick={() => onSelectWeather('clear')}
                className={`p-1.5 rounded-md transition-colors ${
                  weatherEffect === 'clear'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Clear Weather (Fair Skies)"
              >
                <CloudSun className="w-4 h-4" />
              </button>
              <button
                onClick={() => onSelectWeather('rain')}
                className={`p-1.5 rounded-md transition-colors ${
                  weatherEffect === 'rain'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={`Light Rain Shower (${
                  lightingMode === 'duskNight'
                    ? 'Illuminated Night Rain'
                    : lightingMode === 'goldenHour'
                    ? 'Golden Twilight Rain'
                    : 'Overcast Daylight Rain'
                })`}
              >
                <CloudRain className="w-4 h-4" />
              </button>
              <button
                onClick={() => onSelectWeather('fog')}
                className={`p-1.5 rounded-md transition-colors ${
                  weatherEffect === 'fog'
                    ? 'bg-purple-500/20 text-purple-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={`Atmospheric Mist & Fog (${
                  lightingMode === 'duskNight'
                    ? 'Nocturnal Mist & Street Light Halo'
                    : lightingMode === 'goldenHour'
                    ? 'Sunset Amber Haze'
                    : 'Morning Coastal Mist'
                })`}
              >
                <CloudFog className="w-4 h-4" />
              </button>
            </div>

            {/* Isometric (Orthographic) vs Perspective Toggle */}
            <button
              onClick={onToggleOrtho}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isOrtho
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Toggle True Isometric (Orthographic) vs Perspective Camera"
            >
              <Box className="w-3.5 h-3.5" />
              <span className="text-[11px] font-semibold">{isOrtho ? 'Isometric' : 'Perspective'}</span>
            </button>

            {/* Student Traffic Flow Toggle */}
            <button
              onClick={onTogglePedestrianFlow}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border transition-all ${
                showPedestrianFlow
                  ? 'bg-teal-500/20 border-teal-500/50 text-teal-300 shadow-sm shadow-teal-500/10'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle Student Traffic Flow & Animated Pedestrian Pathways"
            >
              <Users className="w-3.5 h-3.5 text-teal-400" />
              <span className="text-[11px] font-semibold hidden lg:inline">
                Traffic Flow
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  showPedestrianFlow ? 'bg-teal-400 animate-pulse' : 'bg-slate-600'
                }`}
              />
            </button>

            {/* Solar Heatmap Toggle */}
            <button
              onClick={onToggleSolarHeatmap}
              className={`p-1.5 rounded-lg border transition-colors ${
                showSolarHeatmap
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-400 shadow-sm'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle Rooftop Solar PV Heatmap Simulation"
            >
              <Zap className="w-4 h-4" />
            </button>

            {/* Wireframe Geometry Toggle */}
            <button
              onClick={onToggleWireframe}
              className={`p-1.5 rounded-lg border transition-colors ${
                wireframe
                  ? 'bg-teal-500/20 border-teal-500/50 text-teal-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle Clean Architectural Wireframe Topology"
            >
              <Layers className="w-4 h-4" />
            </button>

            {/* Labels Pins Toggle */}
            <button
              onClick={onToggleLabels}
              className={`p-1.5 rounded-lg border transition-colors ${
                showLabels
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle 3D Building Label Hotspots"
            >
              <Sparkles className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

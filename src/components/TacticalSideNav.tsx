import React from 'react';
import { LightingMode, WeatherEffect } from '../types/campus';
import {
  Sun,
  Sunset,
  Moon,
  CloudSun,
  CloudRain,
  CloudFog,
  Box,
  Zap,
  Tag,
  Users,
  Compass,
  Activity,
  Images,
  DoorOpen,
} from 'lucide-react';

interface TacticalSideNavProps {
  lightingMode: LightingMode;
  onSelectLighting: (mode: LightingMode) => void;
  weatherEffect: WeatherEffect;
  onSelectWeather: (weather: WeatherEffect) => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  showSolarHeatmap: boolean;
  onToggleSolarHeatmap: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showPedestrianFlow: boolean;
  onTogglePedestrianFlow: () => void;
  isOrtho: boolean;
  onToggleOrtho: () => void;
  onOpenDashboard: () => void;
  onOpenReferences: () => void;
  interiorActive?: boolean;
  onToggleInterior?: () => void;
}

export const TacticalSideNav: React.FC<TacticalSideNavProps> = ({
  lightingMode,
  onSelectLighting,
  weatherEffect,
  onSelectWeather,
  wireframe,
  onToggleWireframe,
  showSolarHeatmap,
  onToggleSolarHeatmap,
  showLabels,
  onToggleLabels,
  showPedestrianFlow,
  onTogglePedestrianFlow,
  isOrtho,
  onToggleOrtho,
  onOpenDashboard,
  onOpenReferences,
  interiorActive = false,
  onToggleInterior,
}) => {
  return (
    <nav className="side-nav">
      {/* Brand Logo Box */}
      <div className="logo-box" title="PBR Visvodaya Digital Twin">
        VT
      </div>

      {/* Technical Navigation Toolbar */}
      <div className="nav-icons">
        {/* Lighting Mode Selector */}
        <button
          onClick={() => onSelectLighting('daylight')}
          className={`icon-btn ${lightingMode === 'daylight' ? 'active' : ''}`}
          title="Daylight Mode (High-Noon Sun • Street Lights OFF)"
        >
          <Sun className="w-5 h-5" />
        </button>

        <button
          onClick={() => onSelectLighting('goldenHour')}
          className={`icon-btn ${lightingMode === 'goldenHour' ? 'active' : ''}`}
          title="Dusk Mode (Sunset Glow • Street Lights ON)"
        >
          <Sunset className="w-5 h-5" />
        </button>

        <button
          onClick={() => onSelectLighting('duskNight')}
          className={`icon-btn ${lightingMode === 'duskNight' ? 'active' : ''}`}
          title="Night Mode (Dark Sky • Street & Window Illumination)"
        >
          <Moon className="w-5 h-5" />
        </button>

        <div style={{ height: '1px', background: 'var(--ink-faint)', width: '28px', margin: '4px 0' }} />

        {/* Dynamic Weather System Selector */}
        <button
          onClick={() => onSelectWeather('clear')}
          className={`icon-btn ${weatherEffect === 'clear' ? 'active' : ''}`}
          title="Clear Atmosphere"
        >
          <CloudSun className="w-5 h-5" />
        </button>

        <button
          onClick={() => onSelectWeather('rain')}
          className={`icon-btn ${weatherEffect === 'rain' ? 'active' : ''}`}
          title="Precipitation Simulation (Dynamic Rain Streaks & Wet Reflective Asphalt)"
        >
          <CloudRain className="w-5 h-5" />
        </button>

        <button
          onClick={() => onSelectWeather('fog')}
          className={`icon-btn ${weatherEffect === 'fog' ? 'active' : ''}`}
          title="Atmospheric Fog (Volumetric Mist Layer)"
        >
          <CloudFog className="w-5 h-5" />
        </button>

        <div style={{ height: '1px', background: 'var(--ink-faint)', width: '28px', margin: '4px 0' }} />

        {/* Architectural Layers & Telemetry Toggles */}
        <button
          onClick={onToggleWireframe}
          className={`icon-btn ${wireframe ? 'active' : ''}`}
          title="Wireframe CAD Geometry"
        >
          <Box className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleSolarHeatmap}
          className={`icon-btn ${showSolarHeatmap ? 'active' : ''}`}
          title="Photovoltaic Solar Radiation Heatmap"
        >
          <Zap className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleLabels}
          className={`icon-btn ${showLabels ? 'active' : ''}`}
          title="Toggle Building Identification Labels"
        >
          <Tag className="w-5 h-5" />
        </button>

        <button
          onClick={onTogglePedestrianFlow}
          className={`icon-btn ${showPedestrianFlow ? 'active' : ''}`}
          title="Pedestrian Circulation Simulation"
        >
          <Users className="w-5 h-5" />
        </button>

        <button
          onClick={onToggleOrtho}
          className={`icon-btn ${isOrtho ? 'active' : ''}`}
          title="Toggle Orthographic 2D Masterplan Projection"
        >
          <Compass className="w-5 h-5" />
        </button>

        {/* South-East Radial Wing Ground Floor Interior Shortcut */}
        <button
          onClick={onToggleInterior}
          className={`icon-btn ${interiorActive ? 'active' : ''}`}
          title={
            interiorActive
              ? 'South-East Radial Wing Ground Floor Interior (Active - Click to Exit)'
              : 'Enter South-East Radial Wing Ground Floor Interior (HOD Office, Classrooms, Lab)'
          }
          style={interiorActive ? { color: '#facc15', borderColor: '#facc15' } : {}}
        >
          <DoorOpen className="w-5 h-5" />
        </button>

        <div style={{ height: '1px', background: 'var(--ink-faint)', width: '28px', margin: '4px 0' }} />

        {/* Modals & Analytics */}
        <button
          onClick={onOpenDashboard}
          className="icon-btn hover:text-emerald-400"
          title="Open BMS Simulated Campus Telemetry Dashboard"
        >
          <Activity className="w-5 h-5 text-emerald-400" />
        </button>

        <button
          onClick={onOpenReferences}
          className="icon-btn hover:text-sky-400"
          title="Open 12 aerial view descriptions"
        >
          <Images className="w-5 h-5 text-sky-400" />
        </button>
      </div>

      {/* System Version Rotated Label */}
      <div style={{ marginTop: 'auto' }}>
        <div
          className="label"
          style={{
            writingMode: 'vertical-lr',
            transform: 'rotate(180deg)',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--ink-muted)',
            letterSpacing: '0.2em',
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>System.V.0.4</span>
        </div>
      </div>
    </nav>
  );
};

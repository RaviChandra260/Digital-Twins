import { useSimulation, Scenario } from '../data/simulation';
import React, { useState } from 'react';
import {
  BuildingInfo,
  LightingMode,
  WeatherEffect,

} from '../types/campus';
import { CAMPUS_BUILDINGS } from '../data/campusData';
import {
  DashboardTheme,
  DASHBOARD_THEMES,
} from '../data/dashboardThemes';
import {
  Activity,
  Zap,
  Users,
  Wind,
  Thermometer,
  Droplets,
  Sun,
  BatteryCharging,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Building2,
  Eye,
  RefreshCw,
  Sliders,
  Gauge,
  X,
  ChevronRight,
  Maximize2,
  Minimize2,
  Radio,
  Compass,
  Info,
  CloudRain,
  CloudFog,
  Palette,
  Sparkles,
} from 'lucide-react';

interface CampusDashboardProps {
  initialTab: DashboardTab;
  scenario: Scenario;
  setScenario: (value: Scenario) => void;
  isOpen: boolean;
  onClose: () => void;
  lightingMode: LightingMode;
  weatherEffect?: WeatherEffect;
  onSelectBuilding: (building: BuildingInfo) => void;
  showPedestrianFlow: boolean;
  onTogglePedestrianFlow: () => void;
  initialTheme?: DashboardTheme;
  onThemeChange?: (theme: DashboardTheme) => void;
}

export type DashboardTab = 'overview' | 'energy' | 'pedestrian' | 'climate' | 'alerts';


export const CampusDashboard: React.FC<CampusDashboardProps> = ({
  initialTab, scenario, setScenario, isOpen,
  onClose,
  lightingMode,
  weatherEffect = 'clear',
  onSelectBuilding,
  showPedestrianFlow,
  onTogglePedestrianFlow,
  initialTheme,
  onThemeChange,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [alertFilter, setAlertFilter] = useState<'all' | 'warning' | 'info' | 'success'>('all');

  // Dashboard Theme State with localStorage persistence (Default: tactical)
  const [dashboardTheme, setDashboardTheme] = useState<DashboardTheme>(() => {
    if (initialTheme) return initialTheme;
    try {
      const saved = localStorage.getItem('pbr_bms_dashboard_theme');
      if (
        saved &&
        (saved === 'tactical' || saved === 'cyber' || saved === 'emerald' || saved === 'stealth')
      ) {
        return saved as DashboardTheme;
      }
    } catch (e) {}
    return 'tactical';
  });

  const handleThemeChange = (newTheme: DashboardTheme) => {
    setDashboardTheme(newTheme);
    try {
      localStorage.setItem('pbr_bms_dashboard_theme', newTheme);
    } catch (e) {}
    if (onThemeChange) {
      onThemeChange(newTheme);
    }
  };

  const currentTheme = DASHBOARD_THEMES[dashboardTheme];

  const telemetry = useSimulation(lightingMode, weatherEffect, scenario);

  if (!isOpen) return null;

  const filteredAlerts = telemetry.alerts.filter((a) => {
    if (alertFilter === 'all') return true;
    return a.type === alertFilter;
  });

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/80 backdrop-blur-md transition-all ${
        isFullScreen ? 'p-0' : ''
      }`}
    >
      {/* Ambient theme glow */}
      <div
        className="absolute w-[800px] h-[500px] rounded-full blur-[140px] pointer-events-none opacity-25 transition-all duration-700"
        style={{ backgroundColor: currentTheme.accentHex }}
      />

      <div
        className={`${currentTheme.modalBgClass} border ${currentTheme.modalBorderClass} rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300 relative z-10 ${
          isFullScreen
            ? 'w-full h-full rounded-none border-none'
            : 'w-full max-w-6xl max-h-[92vh] h-[850px]'
        }`}
      >
        {/* Top Header Bar */}
        <div className={`monitor-head px-6 py-4 ${currentTheme.headerBgClass} flex flex-wrap items-center justify-between gap-4 select-none`}>
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl ${currentTheme.accentBg} border ${currentTheme.accentBorder} ${currentTheme.accentClass} flex items-center justify-center shadow-inner transition-colors duration-300`}
            >
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight font-syne">
                  Campus monitoring
                </h2>
                <span
                  className={`flex items-center gap-1 text-[11px] font-semibold ${currentTheme.badgeText} ${currentTheme.badgeBg} border ${currentTheme.badgeBorder} px-2 py-0.5 rounded-full font-mono transition-colors duration-300`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${currentTheme.accentClass} bg-current animate-ping`} />
                  Simulation
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Kavali, AP · Simulated sensor data
              </p>
            </div>
          </div>

          {/* Right Header Controls: Theme Switcher, Scenario, Fullscreen, Close */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* THEME SELECTOR PILL GROUP */}
            <div className="flex items-center bg-black/50 rounded-lg p-1 border border-white/10 text-xs shadow-inner">
              <span className="text-[10px] uppercase font-bold text-slate-400 px-2 flex items-center gap-1 font-mono">
                <Palette className="w-3 h-3" style={{ color: currentTheme.accentHex }} />
                Theme:
              </span>
              {(['tactical', 'cyber', 'emerald', 'stealth'] as DashboardTheme[]).map((tId) => {
                const th = DASHBOARD_THEMES[tId];
                const isSelected = dashboardTheme === tId;
                return (
                  <button
                    key={tId}
                    onClick={() => handleThemeChange(tId)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono transition-all ${
                      isSelected
                        ? `${th.activeTabClass} scale-[1.02]`
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                    title={`${th.name} — ${th.tagline}`}
                  >
                    <span>{th.icon}</span>
                    <span className="hidden md:inline">{th.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>

            {/* Scenario Selector */}
            <div className="flex items-center bg-black/50 rounded-lg p-1 border border-white/10 text-xs">
              <span className="text-[10px] uppercase font-bold text-slate-400 px-2 flex items-center gap-1 font-mono">
                <Sliders className="w-3 h-3" style={{ color: currentTheme.accentHex }} /> Mode:
              </span>
              <button
                onClick={() => setScenario('normal')}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  scenario === 'normal'
                    ? `${currentTheme.activeTabClass}`
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Normal
              </button>
              <button
                onClick={() => setScenario('peak')}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  scenario === 'peak'
                    ? 'bg-rose-500 text-white font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Peak
              </button>
              <button
                onClick={() => setScenario('eco')}
                className={`px-2.5 py-1 rounded-md font-mono text-[11px] transition-colors ${
                  scenario === 'eco'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Eco
              </button>
            </div>

            <button
              onClick={() => setIsFullScreen((prev) => !prev)}
              className="p-2 rounded-lg bg-black/40 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors"
              title={isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
            >
              {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              aria-label="Close monitoring" onClick={onClose}
              className="p-2 rounded-lg bg-black/40 hover:bg-rose-900/40 text-slate-300 hover:text-rose-300 border border-white/10 transition-colors"
              title="Close Dashboard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="monitor-tabs px-6 border-b border-white/10 bg-black/30 flex items-center justify-between overflow-x-auto scrollbar-none select-none">
          <div className="flex items-center gap-1.5 py-2">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                activeTab === 'overview'
                  ? currentTheme.activeTabClass
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Gauge className="w-4 h-4" />
              <span>Campus Overview</span>
            </button>

            <button
              onClick={() => setActiveTab('energy')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                activeTab === 'energy'
                  ? currentTheme.activeTabClass
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Solar & Microgrid</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                  activeTab === 'energy' ? 'bg-black/40 text-current' : 'bg-black/60 text-slate-300'
                }`}
              >
                {telemetry.totalSolarKw} kW
              </span>
            </button>

            <button
              onClick={() => setActiveTab('pedestrian')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                activeTab === 'pedestrian'
                  ? currentTheme.activeTabClass
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Circulation & Pathways</span>
              <span
                className={`w-2 h-2 rounded-full ${
                  showPedestrianFlow ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                }`}
              />
            </button>

            <button
              onClick={() => setActiveTab('climate')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                activeTab === 'climate'
                  ? currentTheme.activeTabClass
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Thermometer className="w-4 h-4" />
              <span>Indoor Climate & BMS</span>
            </button>

            <button
              onClick={() => setActiveTab('alerts')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                activeTab === 'alerts'
                  ? currentTheme.activeTabClass
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>System Alerts</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                  activeTab === 'alerts' ? 'bg-black/40 text-current' : 'bg-black/60 text-slate-300'
                }`}
              >
                {telemetry.alerts.length}
              </span>
            </button>
          </div>

          {/* Quick status string */}
          <div className="hidden lg:flex items-center gap-3 text-xs text-slate-400 font-mono">
            <span className="flex items-center gap-1.5">
              <span>Theme:</span>
              <strong style={{ color: currentTheme.accentHex }}>{currentTheme.name}</strong>
            </span>
            <span>·</span>
            <span>
              Grid Status: <strong className="text-emerald-400">Synchronized (50.02 Hz)</strong>
            </span>
          </div>
        </div>

        {/* Dashboard Main Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-slate-700">
          {/* TAB 1: CAMPUS OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Top 4 KPI Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Campus Occupancy */}
                <div
                  className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} ${currentTheme.cardHoverBorderClass} rounded-xl p-4 shadow-sm transition-all`}
                >
                  <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-xs font-mono uppercase tracking-wider">Campus Population</span>
                    <Users className="w-4 h-4" style={{ color: currentTheme.accentHex }} />
                  </div>
                  <div className="flex items-baseline gap-2 mb-2 font-mono">
                    <span className="text-2xl font-black text-white">{telemetry.totalOccupancy.toLocaleString()}</span>
                    <span className="text-xs text-slate-400">/ {telemetry.totalCapacity.toLocaleString()} capacity</span>
                  </div>
                  <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden mb-1.5 border border-white/5">
                    <div
                      className={`bg-gradient-to-r ${currentTheme.barGradient} h-full transition-all duration-500`}
                      style={{ width: `${(telemetry.totalOccupancy / telemetry.totalCapacity) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {Math.round((telemetry.totalOccupancy / telemetry.totalCapacity) * 100)}% of model capacity across all sites
                  </p>
                </div>

                {/* Simulated Solar PV Generation */}
                <div
                  className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} ${currentTheme.cardHoverBorderClass} rounded-xl p-4 shadow-sm transition-all`}
                >
                  <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-xs font-mono uppercase tracking-wider">Active Solar PV</span>
                    <Sun className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="flex items-baseline gap-2 mb-2 font-mono">
                    <span className="text-2xl font-black text-amber-400">{telemetry.totalSolarKw} kW</span>
                    <span className="text-xs text-emerald-400 flex items-center font-semibold">
                      <ArrowUpRight className="w-3.5 h-3.5" /> 98% Eff.
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>40 Rooftop PV Arrays Active</span>
                    <span className="text-slate-300 font-mono">1,350 t CO2/yr</span>
                  </div>
                </div>

                {/* Net Power Demand & Storage */}
                <div
                  className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} ${currentTheme.cardHoverBorderClass} rounded-xl p-4 shadow-sm transition-all`}
                >
                  <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-xs font-mono uppercase tracking-wider">Grid Load & Storage</span>
                    <BatteryCharging className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="flex items-baseline gap-2 mb-2 font-mono">
                    <span className="text-2xl font-black text-white">{telemetry.totalPowerDrawKw} kW</span>
                    <span
                      className={`text-xs font-bold ${
                        telemetry.netGridExportKw >= 0 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {telemetry.netGridExportKw >= 0 ? `+${telemetry.netGridExportKw} kW Net` : `${telemetry.netGridExportKw} kW Draw`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>Battery SoC: {telemetry.batterySoC}%</span>
                    <span className="text-emerald-400 font-semibold">Green Campus</span>
                  </div>
                </div>

                {/* Air Quality & Environment */}
                <div
                  className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} ${currentTheme.cardHoverBorderClass} rounded-xl p-4 shadow-sm transition-all`}
                >
                  <div className="flex items-center justify-between text-slate-400 mb-2">
                    <span className="text-xs font-mono uppercase tracking-wider">Air Quality & Ambient</span>
                    <Wind className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="flex items-baseline gap-2 mb-2 font-mono">
                    <span className="text-2xl font-black text-white">{telemetry.campusTemp}°C</span>
                    <span className="text-xs text-slate-400">{telemetry.campusHumidity}% RH</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">AQI Index:</span>
                    <span className="text-emerald-400 font-bold">{telemetry.aqi} • Good</span>
                  </div>
                </div>
              </div>

              {/* Building Master Telemetry Grid */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-wide font-syne">
                      Simulated Building & Wing Telemetry
                    </h3>
                    <p className="text-xs text-slate-400">
                      Simulated sensor telemetry across the central rotunda, four radial wings, and workshops
                    </p>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">
                    Click any structure to focus 3D camera
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {CAMPUS_BUILDINGS.map((building) => {
                    const bData = telemetry.buildingTelemetryMap[building.id];
                    if (!bData) return null;

                    const occPct = Math.round((bData.occupancy / bData.maxOccupancy) * 100);

                    return (
                      <div
                        key={building.id}
                        className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} ${currentTheme.cardHoverBorderClass} rounded-xl p-4 transition-all group shadow-sm flex flex-col justify-between`}
                      >
                        <div>
                          {/* Card Header */}
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className="text-[11px] font-mono font-bold"
                              style={{ color: currentTheme.accentHex }}
                            >
                              {building.code}
                            </span>
                            <span
                              className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${
                                bData.status === 'optimal'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                                  : bData.status === 'peak'
                                  ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                                  : 'bg-black/60 text-slate-300 border border-white/10'
                              }`}
                            >
                              {bData.status.toUpperCase()}
                            </span>
                          </div>

                          <h4 className="text-sm font-bold text-white group-hover:text-amber-300 transition-colors mb-3 leading-snug">
                            {building.name.split('(')[0].trim()}
                          </h4>

                          {/* Occupancy bar */}
                          <div className="space-y-1 mb-3">
                            <div className="flex items-center justify-between text-xs font-mono">
                              <span className="text-slate-400">Occupancy:</span>
                              <span className="text-white font-medium">
                                {bData.occupancy} / {bData.maxOccupancy} ({occPct}%)
                              </span>
                            </div>
                            <div className="w-full bg-black/40 h-1.5 rounded-full overflow-hidden border border-white/5">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  occPct > 80 ? 'bg-rose-500' : `bg-gradient-to-r ${currentTheme.barGradient}`
                                }`}
                                style={{ width: `${occPct}%` }}
                              />
                            </div>
                          </div>

                          {/* Micro stats */}
                          <div className="grid grid-cols-3 gap-2 py-2 border-t border-white/5 text-center text-xs font-mono">
                            <div>
                              <p className="text-[10px] text-slate-400">Solar Gen</p>
                              <p className="font-bold text-amber-400">
                                {bData.solarGenerationKw > 0 ? `${bData.solarGenerationKw} kW` : '—'}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-400">Power Draw</p>
                              <p className="font-bold text-white">{bData.powerDrawKw} kW</p>
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-400">Indoor Temp</p>
                              <p className="font-bold text-sky-300">{bData.tempCelsius}°C</p>
                            </div>
                          </div>
                        </div>

                        {/* Action: Focus Building in 3D */}
                        <button
                          onClick={() => {
                            onSelectBuilding(building);
                            onClose();
                          }}
                          className={`mt-3 w-full py-1.5 px-3 bg-black/40 hover:${currentTheme.activeTabClass} border border-white/10 text-slate-300 text-xs font-mono font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 hover:text-black`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Focus in 3D Model</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SOLAR & MICROGRID TELEMETRY */}
          {activeTab === 'energy' && (
            <div className="space-y-6">
              {/* Solar PV Grid Summary Card */}
              <div
                className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-2xl p-5 shadow-lg`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Sun className="w-5 h-5 text-amber-400" />
                      <h3 className="text-base font-bold text-white font-syne">
                        Rooftop solar simulation
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400">
                      Covers 10 angled racking rows on each of the 4 radial wings plus rotunda umbrella canopy
                    </p>
                  </div>

                  <div className="flex items-center gap-3 font-mono">
                    <div className="bg-black/50 px-3.5 py-2 rounded-xl border border-white/10 text-right">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Active Solar Output</p>
                      <p className="text-xl font-black text-amber-400">{telemetry.totalSolarKw} kW</p>
                    </div>
                    <div className="bg-black/50 px-3.5 py-2 rounded-xl border border-white/10 text-right">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Avoided Carbon</p>
                      <p className="text-xl font-black text-emerald-400">1,420 kg/day</p>
                    </div>
                  </div>
                </div>

                {/* Array breakdown cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {[
                    { id: 'wing_sw', name: 'SW Wing Array', axis: '225° SW' },
                    { id: 'wing_se', name: 'SE Wing Array', axis: '135° SE' },
                    { id: 'wing_nw', name: 'NW Wing Array', axis: '315° NW' },
                    { id: 'wing_ne', name: 'NE Wing Array', axis: '045° NE' },
                    { id: 'rotunda', name: 'Rotunda Dome PV', axis: 'Circular Core' },
                  ].map((arr) => (
                    <div key={arr.id} className="bg-black/40 p-3 rounded-xl border border-white/5 font-mono">
                      <p className="text-[10px] text-slate-400">{arr.name}</p>
                      <p className="text-base font-bold text-white mt-1">
                        {telemetry.buildingTelemetryMap[arr.id]?.solarGenerationKw || 0} kW
                      </p>
                      <p className="text-[10px]" style={{ color: currentTheme.accentHex }}>
                        {arr.axis}
                      </p>
                    </div>
                  ))}
                </div>

                {/* 24-Hour Generation vs Load Curve (Clean SVG Chart) */}
                <div className="mt-6 pt-5 border-t border-white/10">
                  <div className="flex items-center justify-between mb-3 text-xs font-mono">
                    <span className="font-semibold text-white">Illustrative generation and demand · 24 h</span>
                    <div className="flex items-center gap-4 text-[11px]">
                      <span className="flex items-center gap-1.5 text-amber-400">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Solar PV (kW)
                      </span>
                      <span className="flex items-center gap-1.5 text-sky-400">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> Campus Load (kW)
                      </span>
                    </div>
                  </div>

                  {/* SVG Chart */}
                  <div className="h-44 w-full bg-black/60 rounded-xl p-3 border border-white/5 flex items-center justify-center">
                    <svg viewBox="0 0 700 140" className="w-full h-full overflow-visible">
                      <line x1="40" y1="20" x2="680" y2="20" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                      <line x1="40" y1="60" x2="680" y2="60" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                      <line x1="40" y1="100" x2="680" y2="100" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />

                      <text x="32" y="24" fill="#94a3b8" fontSize="9" textAnchor="end" fontFamily="Geist Mono">400kW</text>
                      <text x="32" y="64" fill="#94a3b8" fontSize="9" textAnchor="end" fontFamily="Geist Mono">200kW</text>
                      <text x="32" y="104" fill="#94a3b8" fontSize="9" textAnchor="end" fontFamily="Geist Mono">0kW</text>

                      <path
                        d="M 50 85 Q 120 80, 200 65 T 350 48 T 500 52 T 620 78 T 680 88"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                      />

                      <path
                        d="M 120 100 Q 200 95, 270 55 Q 350 18, 430 50 Q 500 92, 570 100"
                        fill="url(#solarGradientTheme)"
                        stroke={currentTheme.accentHex}
                        strokeWidth="3"
                      />

                      <defs>
                        <linearGradient id="solarGradientTheme" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor={currentTheme.accentHex} stopOpacity="0.45" />
                          <stop offset="100%" stopColor={currentTheme.accentHex} stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      <line x1="340" y1="15" x2="340" y2="115" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="2 2" />
                      <circle cx="340" cy="20" r="4" fill="#f43f5e" />
                      <text x="340" y="128" fill="#f43f5e" fontSize="9" textAnchor="middle" fontWeight="bold" fontFamily="Geist Mono">
                        NOW
                      </text>

                      <text x="50" y="120" fill="#64748b" fontSize="8" textAnchor="middle" fontFamily="Geist Mono">00:00</text>
                      <text x="180" y="120" fill="#64748b" fontSize="8" textAnchor="middle" fontFamily="Geist Mono">06:00</text>
                      <text x="350" y="120" fill="#64748b" fontSize="8" textAnchor="middle" fontFamily="Geist Mono">12:00</text>
                      <text x="520" y="120" fill="#64748b" fontSize="8" textAnchor="middle" fontFamily="Geist Mono">18:00</text>
                      <text x="660" y="120" fill="#64748b" fontSize="8" textAnchor="middle" fontFamily="Geist Mono">23:00</text>
                    </svg>
                  </div>
                </div>
              </div>

              {/* Battery Microgrid & Net Export Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2 font-syne">
                      <BatteryCharging className="w-4 h-4 text-emerald-400" />
                      Campus Battery Energy Storage System (BESS)
                    </h4>
                    <span className="text-xs font-mono font-bold text-emerald-400">{telemetry.batterySoC}%</span>
                  </div>
                  <p className="text-xs text-slate-400 mb-3">
                    500 kWh LiFePO4 battery bank buffered to absorb peak midday solar and supply evening facade illumination.
                  </p>
                  <div className="w-full bg-black/40 h-2.5 rounded-full overflow-hidden mb-2 border border-white/5">
                    <div
                      className="bg-emerald-500 h-full transition-all duration-500"
                      style={{ width: `${telemetry.batterySoC}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                    <span>Grid {telemetry.netGridExportKw>=0?'export':'draw'} · {Math.abs(telemetry.netGridExportKw)} kW</span>
                    <span>Health: 99.1% (Cycle 312)</span>
                  </div>
                </div>

                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2 font-syne">
                      <Zap className="w-4 h-4 text-sky-400" />
                      AP Transco Grid Interconnection
                    </h4>
                    <span className="text-xs font-mono font-bold" style={{ color: currentTheme.accentHex }}>
                      Net Metering Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mb-3">
                    11kV substation feed on eastern perimeter with bidirectional export capability.
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="bg-black/40 p-2.5 rounded-lg border border-white/5">
                      <span className="text-slate-400 block text-[10px]">Net Grid Flow</span>
                      <span className="text-sm font-bold text-white">
                        {telemetry.netGridExportKw >= 0
                          ? `Exporting +${telemetry.netGridExportKw} kW`
                          : `Importing ${Math.abs(telemetry.netGridExportKw)} kW`}
                      </span>
                    </div>
                    <div className="bg-black/40 p-2.5 rounded-lg border border-white/5">
                      <span className="text-slate-400 block text-[10px]">Power Factor</span>
                      <span className="text-sm font-bold text-emerald-400">0.99 (Optimal)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PEDESTRIAN & CIRCULATION ANALYTICS */}
          {activeTab === 'pedestrian' && (
            <div className="space-y-6">
              {/* Circulation Header Summary */}
              <div
                className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4`}
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-5 h-5" style={{ color: currentTheme.accentHex }} />
                    <h3 className="text-base font-bold text-white font-syne">
                      Inter-Wing Circulation & Foot-Traffic Analytics
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400">
                    Simulated footfall telemetry monitoring animated student transitions across the 4 wings and concourse
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={onTogglePedestrianFlow}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition-all ${
                      showPedestrianFlow
                        ? currentTheme.activeTabClass
                        : 'bg-black/40 text-slate-300 border border-white/10'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        showPedestrianFlow ? 'bg-black animate-pulse' : 'bg-slate-500'
                      }`}
                    />
                    <span>{showPedestrianFlow ? 'Animated Flow: ON' : 'Animated Flow: OFF'}</span>
                  </button>
                </div>
              </div>

              {/* Pathway Sensor Flow Table */}
              <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl overflow-hidden`}>
                <div className="px-5 py-3 border-b border-white/10 bg-black/40 flex items-center justify-between font-mono">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                    Monitored Pedestrian Pathways (7 Active Routes • Doors & Gates Only)
                  </h4>
                  <span className="text-[11px]" style={{ color: currentTheme.accentHex }}>
                    Simulated footfall
                  </span>
                </div>

                <div className="divide-y divide-white/5 font-mono">
                  {telemetry.pathways.map((path) => (
                    <div
                      key={path.routeId}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: currentTheme.accentHex }}
                        />
                        <div>
                          <p className="text-xs font-bold text-white">{path.name}</p>
                          <p className="text-[11px] text-slate-400">
                            Transit Flow Rate: {path.flowRatePerMin} students/min
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 text-xs">
                        <div className="w-32 hidden sm:block">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                            <span>Density</span>
                            <span>{path.densityPercent}%</span>
                          </div>
                          <div className="w-full bg-black/40 h-1.5 rounded-full overflow-hidden border border-white/5">
                            <div
                              className={`h-full ${
                                path.densityPercent > 50 ? 'bg-amber-400' : `bg-gradient-to-r ${currentTheme.barGradient}`
                              }`}
                              style={{ width: `${path.densityPercent}%` }}
                            />
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold text-[10px] ${
                            path.congestionLevel === 'free'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-950 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {path.congestionLevel.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transit Patterns Info Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <h5 className="font-bold text-white mb-1.5">South Monumental Entrance</h5>
                  <p className="text-slate-400 leading-relaxed text-[11px]">
                    18-step cascading curved stair is the primary arrival corridor during morning lecture shifts (09:00 IST).
                  </p>
                </div>
                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <h5 className="font-bold text-white mb-1.5">Rotunda Concourse Ring</h5>
                  <p className="text-slate-400 leading-relaxed text-[11px]">
                    Continuous 3.4m wide ring allows cross-wing transit without crowding lecture hall corridors.
                  </p>
                </div>
                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <h5 className="font-bold text-white mb-1.5">Quad Garden Walkways</h5>
                  <p className="text-slate-400 leading-relaxed text-[11px]">
                    Landscaped paths between SW/NW and SE/NE wings provide shaded breezy walking between shifts.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: INDOOR CLIMATE & BMS */}
          {activeTab === 'climate' && (
            <div className="space-y-6">
              <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-2xl p-5 shadow-lg`}>
                <div className="flex items-center gap-2 mb-1">
                  <Thermometer className="w-5 h-5 text-sky-400" />
                  <h3 className="text-base font-bold text-white font-syne">
                    Building Management System (BMS) & Indoor Environmental Quality
                  </h3>
                </div>
                <p className="text-xs text-slate-400 mb-6">
                  Simulated microclimate regulation, HVAC thermal comfort setpoints & natural convective ventilation
                </p>

                {/* Building Climate Matrix */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {CAMPUS_BUILDINGS.map((b) => {
                    const data = telemetry.buildingTelemetryMap[b.id];
                    if (!data) return null;

                    return (
                      <div
                        key={b.id}
                        className="bg-black/40 p-4 rounded-xl border border-white/5 space-y-3 font-mono"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{b.name.split('(')[0].trim()}</span>
                          <span className="text-[10px]" style={{ color: currentTheme.accentHex }}>
                            {b.code}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="bg-white/5 p-2 rounded-lg">
                            <span className="text-[9px] text-slate-400 block">Temperature</span>
                            <span className="font-bold text-white">{data.tempCelsius}°C</span>
                          </div>
                          <div className="bg-white/5 p-2 rounded-lg">
                            <span className="text-[9px] text-slate-400 block">Humidity</span>
                            <span className="font-bold text-sky-300">{data.humidityPercent}%</span>
                          </div>
                          <div className="bg-white/5 p-2 rounded-lg">
                            <span className="text-[9px] text-slate-400 block">CO2 ppm</span>
                            <span className="font-bold text-emerald-400">{data.co2Ppm}</span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                          <span>HVAC Status: Optimal</span>
                          <span className="text-emerald-400">Airflow: 1,200 m³/h</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Rainwater Harvesting & Passive Cooling */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Droplets className="w-4 h-4 text-sky-400" />
                    Campus Rainwater Harvesting (RWH)
                  </h4>
                  <p className="text-xs text-slate-400 mb-3">
                    Subsurface retention tanks collecting roof runoff from the 4 radial wings and central rotunda.
                  </p>
                  <div className="flex items-center justify-between text-xs mb-1.5 font-mono">
                    <span className="text-slate-300">Underground Reservoir Level:</span>
                    <span className="font-bold text-white">76% (185,000 Liters)</span>
                  </div>
                  <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden mb-2 border border-white/5">
                    <div className="bg-sky-400 h-full" style={{ width: '76%' }} />
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono">Used for quad landscape irrigation & greywater recycling.</p>
                </div>

                <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl p-4`}>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-1.5 font-mono">
                    <Wind className="w-4 h-4" style={{ color: currentTheme.accentHex }} />
                    Rotunda Stack-Effect Passive Cooling
                  </h4>
                  <p className="text-xs text-slate-400 mb-3">
                    Central umbrella rotunda dome acts as a monumental natural thermal chimney.
                  </p>
                  <div className="space-y-1.5 text-xs text-slate-300 font-mono">
                    <div className="flex justify-between">
                      <span>Stack Velocity:</span>
                      <strong className="text-emerald-400">2.4 m/s convective draw</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>AC Load Reduction:</span>
                      <strong style={{ color: currentTheme.accentHex }}>24% vs baseline</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Automatic Louvers:</span>
                      <strong className="text-white">Opened (35° tilt)</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SYSTEM ALERTS & SCADA LOGS */}
          {activeTab === 'alerts' && (
            <div className="space-y-4">
              {/* Alert Filter Buttons */}
              <div className="flex flex-wrap gap-2 items-center justify-between font-mono">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    onClick={() => setAlertFilter('all')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      alertFilter === 'all'
                        ? currentTheme.activeTabClass
                        : 'bg-black/40 text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    All Alerts ({telemetry.alerts.length})
                  </button>
                  <button
                    onClick={() => setAlertFilter('info')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      alertFilter === 'info'
                        ? 'bg-sky-500 text-white font-bold'
                        : 'bg-black/40 text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    Info
                  </button>
                  <button
                    onClick={() => setAlertFilter('warning')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      alertFilter === 'warning'
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-black/40 text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    Warnings
                  </button>
                  <button
                    onClick={() => setAlertFilter('success')}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      alertFilter === 'success'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-black/40 text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    Optimization
                  </button>
                </div>

                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Simulated Event Bus
                </span>
              </div>

              {/* Alerts List */}
              <div className={`${currentTheme.cardBgClass} border ${currentTheme.cardBorderClass} rounded-xl overflow-hidden divide-y divide-white/5 font-mono`}>
                {filteredAlerts.map((alert) => (
                  <div key={alert.id} className="p-4 flex items-start gap-3 hover:bg-white/5 transition-colors">
                    <div className="mt-0.5">
                      {alert.type === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                      ) : alert.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Info className="w-4 h-4 text-sky-400" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-white">{alert.system}</span>
                        <span className="text-[10px] text-slate-400">{alert.timestamp}</span>
                      </div>
                      <p className="text-xs text-slate-300">{alert.message}</p>
                      {alert.buildingId && <button className="text-xs text-sky-300 mt-2 underline" onClick={() => {
                        const building = CAMPUS_BUILDINGS.find(b => b.id === alert.buildingId);
                        if (building) { onSelectBuilding(building); onClose(); }
                      }}>Inspect building</button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className={`hidden md:flex px-6 py-3 border-t border-white/10 ${currentTheme.headerBgClass} flex-wrap items-center justify-between gap-3 text-xs text-slate-400 font-mono select-none`}>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: currentTheme.accentHex }} />
            <span>
              Theme: <strong style={{ color: currentTheme.accentHex }}>{currentTheme.name}</strong> •{' '}
              {currentTheme.subtitle}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>Source: <strong>Simulation</strong></span>
            <span>·</span>
            <span>Microgrid: <strong>{telemetry.netGridExportKw < 0 ? 'Importing' : 'Exporting'}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
};

import type {ModelSettings} from './Insights';
import {useSimulation} from '../data/simulation';
import {TwinPanel} from './TwinPanel';
import {DirectoryContext,DirectoryStatus} from './CampusDirectory';
import type {Target} from './CatalogFields';

import React, { useState } from 'react';
import { BuildingInfo, InteriorRoomId } from '../types/campus';
import { CAMPUS_BUILDINGS, SOUTH_EAST_WING_ROOMS } from '../data/campusData';
import {
  BuildingOccupancyData,
  DensityScenario,
  getBuildingOccupancy,
  getDensityLevel,
  getDensityColor,
} from '../data/occupancyData';
import {
  Maximize2,
  ChevronDown,
  Gauge,
  Activity,
  Layers,
  ChevronRight,
  Eye,
  Box,
} from 'lucide-react';

interface BuildingInspectorProps {
  floor:number;
  setFloor:(value:number)=>void;
  model:ModelSettings;
  target?:Target;
  selectedBuilding: BuildingInfo | null;
  onSelectBuilding: (building: BuildingInfo | null) => void;
  onFocusBuilding: (building: BuildingInfo) => void;
  interiorActive?: boolean;
  onToggleInteriorActive?: (active: boolean) => void;
  activeRoomId?: InteriorRoomId | null;
  onSelectInteriorRoom?: (roomId: InteriorRoomId | null) => void;
  isCutaway?: boolean;
  onToggleCutaway?: () => void;
}

// Calibrated Tactical Radial Occupancy Speedometer
const TacticalGauge: React.FC<{
  occupancyData: BuildingOccupancyData;
}> = ({ occupancyData }) => {
  const { occupancyPercent, densityLevel } = occupancyData;
  const colorConfig = getDensityColor(densityLevel);
  const radius = 64;
  const arcLength = Math.PI * radius; // ~201.06
  const strokeDashoffset = arcLength * (1 - Math.min(100, Math.max(0, occupancyPercent)) / 100);

  const angleRad = (Math.PI * Math.min(100, Math.max(0, occupancyPercent))) / 100;
  const tipX = 85 - radius * Math.cos(angleRad);
  const tipY = 78 - radius * Math.sin(angleRad);

  return (
    <div className="relative my-2 py-2 flex flex-col items-center select-none">
      <svg viewBox="0 0 170 95" className="w-full max-w-[210px] overflow-visible">
        <defs>
          <filter id="tacticalGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Background track */}
        <path
          d="M 21 78 A 64 64 0 0 1 149 78"
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Active progress arc */}
        <path
          d="M 21 78 A 64 64 0 0 1 149 78"
          fill="none"
          stroke={colorConfig.hex}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={arcLength}
          strokeDashoffset={strokeDashoffset}
          filter="url(#tacticalGlow)"
          className="transition-all duration-700 ease-out"
        />

        {/* Needle Tip Marker */}
        <circle
          cx={tipX}
          cy={tipY}
          r="4.5"
          fill="#ffffff"
          stroke={colorConfig.hex}
          strokeWidth="2.5"
          filter="url(#tacticalGlow)"
          className="transition-all duration-700 ease-out"
        />

        {/* Ticks */}
        <text x="14" y="82" fill="rgba(255, 255, 255, 0.3)" fontSize="7" fontFamily="Geist Mono">
          0%
        </text>
        <text x="85" y="10" fill="rgba(255, 255, 255, 0.3)" fontSize="7" textAnchor="middle" fontFamily="Geist Mono">
          50%
        </text>
        <text x="156" y="82" fill="rgba(255, 255, 255, 0.3)" fontSize="7" fontFamily="Geist Mono">
          100%
        </text>
      </svg>
    </div>
  );
};

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({
  target,model,floor,setFloor,
  selectedBuilding,
  onSelectBuilding,
  onFocusBuilding,
  interiorActive = false,
  onToggleInteriorActive,
  activeRoomId = null,
  onSelectInteriorRoom,
  isCutaway = true,
  onToggleCutaway,
}) => {
  const [densityScenario, setDensityScenario] = useState<DensityScenario>('auto');
  const {tick,buildingTelemetryMap}=useSimulation(model.light,model.weather,model.scenario);
  const {sites}=React.useContext(DirectoryContext);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);

  // Default to North-West Radial Wing as showcased in Variation 5 mockup, or rotunda
  const displayBuilding: BuildingInfo =
    selectedBuilding ||
    CAMPUS_BUILDINGS.find((b) => b.id === 'wing_nw') ||
    CAMPUS_BUILDINGS[0];

  const records=sites.get(displayBuilding.id)??[];
  const meter=buildingTelemetryMap[displayBuilding.id];
  function occupancy(id:string){
    const base=getBuildingOccupancy(id,tick,densityScenario);
    const b=buildingTelemetryMap[id];
    if(densityScenario!=='auto'||!b)return base;
    const pct=Math.round(b.occupancy*100/b.maxOccupancy);
    return {...base,currentOccupancy:b.occupancy,maxOccupancy:b.maxOccupancy,occupancyPercent:pct,densityLevel:getDensityLevel(pct)};
  }
  const currentOcc=occupancy(displayBuilding.id);
  const densityColor = getDensityColor(currentOcc.densityLevel);
  const activeRoom =
    SOUTH_EAST_WING_ROOMS.find((r) => r.id === activeRoomId) || SOUTH_EAST_WING_ROOMS[1];

  // Architectural Specs mapping
  const getStructuralSpecs = (b: BuildingInfo) => {
    switch (b.id) {
      case 'rotunda':
        return [
          { key: 'Design Type', val: 'Octagonal Rotunda & Cascading Stairs' },
          { key: 'Energy Source', val: 'Solar Umbrella Dome Linked' },
          { key: 'Structure', val: 'Atrium Concourse Hub' },
          { key: 'Scale', val: 'Campus model' },
        ];
      case 'wing_sw':
      case 'wing_se':
      case 'wing_nw':
      case 'wing_ne':
        return [
          { key: 'Design Type', val: 'Columnar Pilasters & Window Grids' },
          { key: 'Energy Source', val: 'PV Arrays Linked' },
          { key: 'Structure', val: 'Ventilation Void Core' },
          { key: 'Scale', val: '1:1 Precision' },
        ];
      case 'workshop_north':
        return [
          { key: 'Design Type', val: 'Exposed Steel Truss Girder Roof' },
          { key: 'Energy Source', val: 'Dedicated Substation Feeder' },
          { key: 'Structure', val: 'Heavy Fabrication Pavilion' },
          { key: 'Scale', val: '1:1 Industrial Clearance' },
        ];
      case 'parking_bike_west':
      case 'parking_bike_east':
        return [
          { key: 'Design Type', val: 'Covered Cantilever Steel Canopies' },
          { key: 'Energy Source', val: 'Solar LED Fixtures' },
          { key: 'Structure', val: 'Bikes & Scooters Only' },
          { key: 'Scale', val: '120 Stalls Capacity' },
        ];
      default:
        return [
          { key: 'Design Type', val: 'Reinforced Concrete Post & Beam' },
          { key: 'Energy Source', val: 'Campus Grid Linked' },
          { key: 'Structure', val: 'Photogrammetric Spec' },
          { key: 'Scale', val: '1:1 Precision' },
        ];
    }
  };

  const specs = getStructuralSpecs(displayBuilding);

  return (
    <aside className="data-panel">
      {/* Panel Header */}
      <div className="panel-header">
        <div className="flex items-center justify-between mb-1">
          <span className="label">Simulation</span>
          <button
            onClick={() => setSelectorOpen((prev) => !prev)}
            className="flex items-center gap-1 text-[10px] font-mono text-amber-400 hover:text-white transition-colors uppercase tracking-wider py-0.5 px-1.5 rounded border border-white/10 hover:border-amber-400/50"
          >
            <span>Change Structure</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

        {/* Building Selector Dropdown */}
        {selectorOpen && (
          <div className="mb-3 p-2 bg-[#0a0a0b] border border-white/10 rounded-sm space-y-1 max-h-48 overflow-y-auto">
            {CAMPUS_BUILDINGS.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  
                  onFocusBuilding(b);
                  setSelectorOpen(false);
                }}
                className={`w-full text-left px-2 py-1.5 text-[11px] font-mono flex items-center justify-between rounded transition-colors ${
                  displayBuilding.id === b.id
                    ? 'bg-amber-400/20 text-amber-300 font-bold'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <span className="truncate">{b.name}</span>
                <span className="text-[9px] text-white/40 shrink-0 ml-1">{b.code}</span>
              </button>
            ))}
          </div>
        )}

        <h1 className="tactical-title">{records[0]?.building??displayBuilding.name}</h1>
        <p className="subhead">{records[0]?.site??'KAVALI, AP'} • CAMPUS MODEL</p>
        <DirectoryStatus/>
        {meter&&<div className="site-meter">Simulation · {model.scenario} · {meter.powerDrawKw} kW · {meter.tempCelsius} °C · {meter.humidityPercent}% RH · {meter.co2Ppm} ppm CO₂</div>}
      </div>
      <TwinPanel building={displayBuilding} level={floor} roomCode={target?.level===floor?target.roomCode:undefined}
        active={interiorActive?activeRoomId:null} enter={id=>onSelectInteriorRoom?.(id)} change={i=>{
          setFloor(i);
          if(displayBuilding.id==='wing_se'&&[0,1].includes(i))onSelectInteriorRoom?.(i?'first_plan':'floor_plan');
          else if(interiorActive)onToggleInteriorActive?.(false);
        }}/>

      {/* Card 1: Occupancy Metrics */}
      <div className="card">
        <div className="flex items-center justify-between">
          <span className="label">Building occupancy</span>
          {/* Density Mode Switcher */}
          <div className="flex items-center gap-1 bg-[#0a0a0b] p-0.5 rounded border border-white/10">
            {(['auto', 'low', 'normal', 'peak'] as DensityScenario[]).map((sc) => (
              <button
                key={sc}
                onClick={() => setDensityScenario(sc)}
                className={`px-1.5 py-0.5 rounded text-[8px] font-mono uppercase transition-colors ${
                  densityScenario === sc
                    ? 'bg-amber-400 text-black font-bold'
                    : 'text-white/40 hover:text-white'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>
        </div>

        <div className="site-meter">Simulation · {densityScenario==='auto'?'Campus scenario':'Local override'}</div>
        <div className="stat-main">{currentOcc.occupancyPercent}%</div>
        <p className="stat-label" style={{ color: densityColor.hex }}>
          {densityColor.label} Flow
        </p>

        {/* Calibrated SVG Gauge */}
        <TacticalGauge occupancyData={currentOcc} />

        <div className="stat-grid" style={{ marginTop: '16px' }}>
          <div>
            <div className="stat-label">Current</div>
            <div className="stat-val">
              {currentOcc.currentOccupancy}{' '}
              <span className="text-[10px] text-white/40 font-normal">/ {currentOcc.maxOccupancy}</span>
            </div>
          </div>
          <div>
            <div className="stat-label">Trend</div>
            <div className="stat-val">
              {currentOcc.trend === 'rising'
                ? '+ Active'
                : currentOcc.trend === 'falling'
                ? '- Easing'
                : '= Steady'}
            </div>
          </div>
        </div>
      </div>

      {/* Interior Digital Twin Section (South-East Radial Wing Ground Floor) */}
      {displayBuilding.id === 'wing_se' && floor===0 && (
        <div className="card" style={{ borderTop: '2px solid var(--accent)' }}>
          <div className="flex items-center justify-between">
            <span className="label" style={{ color: 'var(--accent)', marginBottom: 0 }}>
              🏛️ Interior Digital Twin
            </span>
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 border border-amber-400/30">
              GROUND
            </span>
          </div>

          <p className="text-[11px] text-white/70 mt-2 leading-relaxed">
            South-East Radial Wing Ground Floor: Modelled HOD Office suite, lecture hall, embedded lab & central corridor.
          </p>

          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                if (!interiorActive) {
                  const seWing = CAMPUS_BUILDINGS.find((b) => b.id === 'wing_se');
                  if (seWing) onSelectBuilding(seWing);
                  onToggleInteriorActive?.(true);
                  if (!activeRoomId) onSelectInteriorRoom?.('hod_office');
                } else {
                  onToggleInteriorActive?.(false);
                }
              }}
              className={`flex-1 py-2 px-3 rounded font-mono text-[10px] font-bold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 ${
                interiorActive
                  ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                  : 'bg-amber-400 text-black hover:bg-amber-300'
              }`}
            >
              {interiorActive ? '✓ Interior Active (Click to Exit)' : '▶ Explore Ground Floor'}
            </button>

            {interiorActive && (
              <button
                onClick={onToggleCutaway}
                className="py-2 px-2.5 rounded font-mono text-[9px] border border-white/20 hover:border-amber-400 text-white/80 hover:text-white transition-colors"
                title={isCutaway ? 'Roof is cut away. Click to enclose ceiling.' : 'Ceiling is enclosed. Click to cut away roof.'}
              >
                {isCutaway ? 'Plan Mode' : 'Enclosed'}
              </button>
            )}
          </div>

          {/* Room Navigation Buttons */}
          {interiorActive && (
            <div className="mt-3 space-y-1.5">
              <span className="text-[10px] font-mono text-white/40 block mb-1">
                CLICK ROOM FOR EYE-LEVEL CAMERA TOUR:
              </span>
              {SOUTH_EAST_WING_ROOMS.map((room) => {
                const isRoomActive = activeRoomId === room.id;
                return (
                  <button
                    key={room.id}
                    onClick={() => onSelectInteriorRoom?.(room.id)}
                    className={`w-full text-left p-2 rounded text-[11px] font-mono flex items-center justify-between transition-all ${
                      isRoomActive
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                        : 'bg-black/40 hover:bg-white/5 text-white/70 border border-transparent'
                    }`}
                  >
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        {room.name}
                        {room.id === 'hod_office' && (
                          <span className="text-[8px] bg-rose-950/80 text-rose-300 border border-rose-500/40 px-1 py-0.2 rounded font-mono">
                            3D model
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-white/40">{room.code} • {room.status}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-emerald-400 font-mono">
                        {room.occupancy}/{room.capacity}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Room Inspection Specs */}
          {interiorActive && activeRoom && (
            <div className="mt-3 p-2.5 bg-black/60 rounded border border-white/10 text-[10px] font-mono space-y-2">
              <div className="flex items-center justify-between text-amber-300 font-bold">
                <span>{activeRoom.name}</span>
                <span className="text-white/40">{activeRoom.code}</span>
              </div>
              <p className="text-white/60 leading-relaxed text-[10px]">
                {activeRoom.description}
              </p>
              <div className="border-t border-white/10 pt-2 space-y-1">
                <span className="text-white/40 uppercase text-[9px] block">Institutional Equipment & Specs:</span>
                {activeRoom.features.map((feat: string, i: number) => (
                  <div key={i} className="flex items-start gap-1.5 text-white/80">
                    <span className="text-amber-400 shrink-0">•</span>
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Card 2: Structural Analysis */}
      <div className="card">
        <span className="label">Structural Analysis</span>
        <div className="stat-grid" style={{ marginTop: '12px' }}>
          <div>
            <div className="stat-label">Levels</div>
            <div className="stat-val">
              {['energy','landscape'].includes(displayBuilding.category)?'Outdoor site':displayBuilding.floors===1?'Ground':`G+${displayBuilding.floors - 1}`}
            </div>
          </div>
          <div>
            <div className="stat-label">Apex</div>
            <div className="stat-val">{displayBuilding.heightMeters}m Elevation</div>
          </div>
        </div>
        <div className="stat-grid" style={{ marginTop: '12px' }}>
          <div>
            <div className="stat-label">Footprint</div>
            <div className="stat-val">{(displayBuilding.areaSqFt / 1000).toFixed(1)}k sq ft</div>
          </div>
          <div>
            <div className="stat-label">Axis</div>
            <div className="stat-val text-xs truncate" title={displayBuilding.orientation}>
              {displayBuilding.orientation.split(' ')[0]}
            </div>
          </div>
        </div>
      </div>

      {/* Card 3: Zone Breakdown */}
      {currentOcc.zones && currentOcc.zones.length > 0 && (
        <div className="card">
          <span className="label">Zone Breakdown</span>
          <div style={{ marginTop: '12px' }}>
            {currentOcc.zones.map((zone, idx) => (
              <div key={idx} style={{ marginTop: idx > 0 ? '14px' : '0' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                    marginBottom: '6px',
                    color: 'var(--ink)',
                  }}
                >
                  <span className="text-white/80">{zone.name}</span>
                  <span className="font-mono text-white/70">{zone.percent}%</span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${zone.percent}%`,
                      backgroundColor:
                        zone.densityLevel === 'high'
                          ? '#f43f5e'
                          : zone.densityLevel === 'medium'
                          ? 'var(--accent)'
                          : '#10b981',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Card 4: Architectural Specs */}
      <div className="card">
        <span className="label">Architectural Specs</span>
        <ul className="feature-list">
          {specs.map((item, idx) => (
            <li key={idx}>
              <span>{item.key}</span>
              <span>{item.val}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Toggle Campus Directory */}
      <div className="card" style={{ borderBottom: '1px solid var(--ink-faint)' }}>
        <button
          onClick={() => setShowDirectory((prev) => !prev)}
          className="w-full flex items-center justify-between text-left group"
        >
          <span className="label mb-0">Campus Directory (11)</span>
          <span className="text-[10px] font-mono text-white/40 group-hover:text-amber-400">
            {showDirectory ? 'Hide' : 'Expand'}
          </span>
        </button>

        {showDirectory && (
          <div className="mt-3 space-y-1.5 max-h-56 overflow-y-auto">
            {CAMPUS_BUILDINGS.map((b) => {
              const bOcc = occupancy(b.id);
              const bColor = getDensityColor(bOcc.densityLevel);
              const isSelected = displayBuilding.id === b.id;

              return (
                <button
                  key={b.id}
                  onClick={() => {
                    
                    onFocusBuilding(b);
                  }}
                  className={`w-full text-left p-2 rounded transition-colors text-[11px] font-mono flex items-center justify-between ${
                    isSelected
                      ? 'bg-amber-400/15 text-amber-300 border border-amber-400/40'
                      : 'bg-[#0a0a0b]/60 hover:bg-white/5 text-white/70 border border-transparent'
                  }`}
                >
                  <div className="truncate pr-2">
                    <p className="truncate font-semibold flex items-center gap-1.5">
                      {b.name}
                      {b.id === 'wing_se' && (
                        <span className="text-[8px] px-1 py-0.2 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 font-mono">
                          INTERIOR GF
                        </span>
                      )}
                    </p>
                    <p className="text-[9px] text-white/40">{b.code}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="text-[9px] px-1 py-0.2 rounded"
                      style={{ color: bColor.hex, border: `1px solid ${bColor.hex}40` }}
                    >
                      {bOcc.occupancyPercent}%
                    </span>
                    <ChevronRight className="w-3 h-3 text-white/30" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Focus Action Button */}
      <button
        onClick={() => onFocusBuilding(displayBuilding)}
        className="btn-action"
      >
        <Maximize2 className="w-3.5 h-3.5 text-black" />
        <span>Focus Building View</span>
      </button>
    </aside>
  );
};

import {DirectoryContext,useDirectory} from './components/CampusDirectory';
import type {Target} from './components/CatalogFields';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Portal,currentUser,type Account } from './components/Portal';
import { FIRST_FLOOR,isFirstFloor } from './data/firstFloor';
import { Overview } from './components/Overview';
import {CampusProvider} from './components/SmartCampus';
import {Insights} from './components/Insights';
import {Institute} from './components/Institute';
import type {Page} from './components/Advanced';
const Advanced=React.lazy(()=>import('./components/Advanced'));
const CampusOperations=React.lazy(()=>import('./components/CampusOperations'));
import type { DashboardTab } from './components/CampusDashboard';
import type { Scenario } from './data/simulation';
import { ArrowLeft } from 'lucide-react';
const Campus3DViewer = React.lazy(() => import('./components/Campus3DViewer').then(m=>({default:m.Campus3DViewer})));
const CampusDashboard = React.lazy(() => import('./components/CampusDashboard').then(m=>({default:m.CampusDashboard})));
class ViewerBoundary extends React.Component<React.PropsWithChildren, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    return this.state.failed ? <div className="loading" role="alert">3D view unavailable. Check WebGL and your connection. <button onClick={()=>location.reload()}>Reload</button></div> : this.props.children;
  }
}

import { TacticalSideNav } from './components/TacticalSideNav';
import { BuildingInspector } from './components/BuildingInspector';
import { ReferenceViewerModal } from './components/ReferenceViewerModal';
import { CompassScaleOverlay } from './components/CompassScaleOverlay';

import { BuildingInfo, CameraPreset, LightingMode, WeatherEffect, InteriorRoomId } from './types/campus';
import { CAMERA_PRESETS, CAMPUS_BUILDINGS, SOUTH_EAST_WING_ROOMS } from './data/campusData';

export default function App() {
  const [selectedBuilding,setSelectedBuilding] = useState<BuildingInfo | null>(null);
  const [audience,setAudience] = useState('Campus');
  const [user,setUser]=useState<Account|null>(null);
  const [tool,showTool]=useState<Page|null>(null);
  const [portal,setPortal]=useState(false);
  const directory=useDirectory(user?.id,portal);
  const [floor,setFloor]=useState(0);
  const [target,setTarget]=useState<Target>();
  React.useEffect(()=>{
    if(portal)return;
    let active=true;
    const sync=()=>currentUser().then(u=>{if(active)setUser(u);}).catch(()=>{if(active)setUser(null);});
    sync();
    window.addEventListener('focus',sync);
    return ()=>{active=false;window.removeEventListener('focus',sync);};
  },[portal]);
  const [exploring,setExploring] = useState(false);
  const [monitor, setMonitor] = useState<DashboardTab | null>(null);
  const [scenario, setScenario] = useState<Scenario>('normal');
  React.useEffect(() => {
    const close = (event:KeyboardEvent) => {
      if (event.key === 'Escape') { setMonitor(null); setReferenceModalOpen(false); }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown',close);
  }, []);
  const [activePreset, setActivePreset] = useState<CameraPreset>(CAMERA_PRESETS[0]); // Isometric
  const [lightingMode, setLightingMode] = useState<LightingMode>('daylight');
  const [weatherEffect, setWeatherEffect] = useState<WeatherEffect>('clear');
  const [showLabels, setShowLabels] = useState<boolean>(false);
  const [showSolarHeatmap, setShowSolarHeatmap] = useState<boolean>(false);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [isOrtho, setIsOrtho] = useState<boolean>(false);
  const [showPedestrianFlow, setShowPedestrianFlow] = useState<boolean>(false);
  const [referenceModalOpen, setReferenceModalOpen] = useState<boolean>(false);


  // Interior Digital Twin State (South-East Radial Wing Ground Floor)
  const [interiorActive, setInteriorActive] = useState<boolean>(false);
  const [activeRoomId, setActiveRoomId] = useState<InteriorRoomId | null>('hod_office');
  const first=isFirstFloor(activeRoomId);
  const [isCutaway, setIsCutaway] = useState<boolean>(true);

  const screenshotTriggerRef = useRef<(() => void) | null>(null);

  const handleFocusBuilding = (building: BuildingInfo | null) => {
    if (!building) return;
    setExploring(true);
    setFloor(0);
    setTarget(undefined);
    setSelectedBuilding({...building});
    setInteriorActive(false);
    setIsOrtho(false);
  };
  const reset = () => {
    setFloor(0);
    setTarget(undefined);
    setInteriorActive(false);
    setIsOrtho(false);
    setSelectedBuilding(null);
    setActivePreset({...CAMERA_PRESETS[0]});
  };
  const home = () => { reset(); setExploring(false); };
  const handleTakeScreenshot = () => {
    if (screenshotTriggerRef.current) {
      screenshotTriggerRef.current();
    }
  };

  const handleEnterInterior = (roomId?: InteriorRoomId) => {
    setExploring(true);
    setIsOrtho(false);
    const seWing = CAMPUS_BUILDINGS.find((b) => b.id === 'wing_se');
    if (seWing) setSelectedBuilding(seWing);
    setInteriorActive(true);
    setIsCutaway(true);
    setFloor(isFirstFloor(roomId)?1:0);
    setActiveRoomId(roomId || 'hod_office');
  };

  function locate(t:Target){
    const site=CAMPUS_BUILDINGS.find(b=>b.id===t.model_key);
    if(!site)return;
    setPortal(false);
    handleFocusBuilding(site);
    setTarget(t);
    setFloor(t.level??0);
    if(t.room_key)handleEnterInterior(t.room_key);
    else if(site.id==='wing_se'&&(t.level===0||t.level===1)&&!t.roomCode)
      handleEnterInterior(t.level?'first_plan':'floor_plan');
  }

  const handleExitInterior = () => {
    setInteriorActive(false);
  };

  return (
    <CampusProvider user={user} portal={portal}>
    <div className={exploring ? 'explorer' + (selectedBuilding ? ' inspecting' : '') : 'overview'}>
      {!exploring && <>
        <DirectoryContext.Provider value={directory}><Overview tools={showTool} locate={locate} user={user} showPortal={()=>setPortal(true)} audience={user?user.role[0].toUpperCase()+user.role.slice(1):audience} setAudience={setAudience} open={setMonitor} expand={()=>setExploring(true)} focus={handleFocusBuilding}
          enter={handleEnterInterior} reset={reset} labels={showLabels} toggle={()=>setShowLabels(v=>!v)}/></DirectoryContext.Provider>
        <Insights light={lightingMode} weather={weatherEffect} scenario={scenario} open={setMonitor} change={setScenario}
          focus={handleFocusBuilding} paused={portal||!!monitor||!!tool}/>
        <React.Suspense fallback={<div className="campus-operations">Loading operations…</div>}>
          <CampusOperations locate={locate} portal={()=>setPortal(true)}/>
        </React.Suspense>
        <Institute/>
      </>}
      {exploring && <>
      {/* 1. Technical Left Nav (80px) */}
      <TacticalSideNav
        lightingMode={lightingMode}
        onSelectLighting={setLightingMode}
        weatherEffect={weatherEffect}
        onSelectWeather={setWeatherEffect}
        wireframe={wireframe}
        onToggleWireframe={() => setWireframe((prev) => !prev)}
        showSolarHeatmap={showSolarHeatmap}
        onToggleSolarHeatmap={() => setShowSolarHeatmap((prev) => !prev)}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((prev) => !prev)}
        showPedestrianFlow={showPedestrianFlow}
        onTogglePedestrianFlow={() => setShowPedestrianFlow((prev) => !prev)}
        isOrtho={isOrtho}
        onToggleOrtho={() => setIsOrtho((prev) => !prev)}
        onOpenDashboard={() => setMonitor('overview')}
        onOpenReferences={() => setReferenceModalOpen(true)}
        interiorActive={interiorActive}
        onToggleInterior={() => {
          if (interiorActive) handleExitInterior();
          else handleEnterInterior();
        }}
      />

      {/* 2. Technical Data Panel (340px) */}
      {selectedBuilding && <DirectoryContext.Provider value={directory}><BuildingInspector floor={floor} setFloor={i=>{setFloor(i);setTarget(undefined)}} model={{light:lightingMode,weather:weatherEffect,scenario}} target={target} key={selectedBuilding.id}
        selectedBuilding={selectedBuilding}
        onSelectBuilding={handleFocusBuilding}
        onFocusBuilding={handleFocusBuilding}
        interiorActive={interiorActive}
        onToggleInteriorActive={(active) => {
          if (active) handleEnterInterior();
          else handleExitInterior();
        }}
        activeRoomId={activeRoomId}
        onSelectInteriorRoom={rId=>handleEnterInterior(rId||'floor_plan')}
        isCutaway={isCutaway}
        onToggleCutaway={() => setIsCutaway((prev) => !prev)}
      /></DirectoryContext.Provider>}
      </>}

      {/* 3. Main Viewport */}
      <main className="main-viewport">
        {/* Radial dot grid pattern */}
        <div className="bg-pattern" />

        {/* 3D WebGL Architectural Digital Twin Canvas */}
        <ViewerBoundary><React.Suspense fallback={<div role="status" className="loading">Loading campus…</div>}>
        <Campus3DViewer floor={floor} paused={portal || !!tool || !!monitor || referenceModalOpen}
          selectedBuilding={selectedBuilding}
          onSelectBuilding={handleFocusBuilding}
          activePreset={activePreset}
          lightingMode={lightingMode}
          weatherEffect={weatherEffect}
          showLabels={showLabels}
          showSolarHeatmap={showSolarHeatmap}
          wireframe={wireframe}
          isOrtho={isOrtho}
          showPedestrianFlow={showPedestrianFlow}
          onTakeScreenshotReady={(fn) => {
            screenshotTriggerRef.current = fn;
          }}
          interiorActive={interiorActive}
          activeRoomId={activeRoomId}
          onSelectInteriorRoom={(rId) => {
            setFloor(isFirstFloor(rId)?1:0);
            setActiveRoomId(rId);
            setInteriorActive(true);
          }}
          isCutaway={isCutaway}
          onToggleCutaway={() => setIsCutaway((prev) => !prev)}
        />

        </React.Suspense></ViewerBoundary>
        {!exploring && <div className="map-hint">Drag to rotate · Scroll or pinch to zoom</div>}
        {exploring && <>
        <div className="return"><button onClick={home}><ArrowLeft size={16}/> Overview</button>
          {selectedBuilding && <button onClick={reset}>Full campus</button>}</div>
        <div className="overlay-top">
          {/* Interior vs Exterior quick mode toggle */}
          {interiorActive ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleExitInterior}
                className="pill cursor-pointer hover:border-amber-400 text-amber-300 font-bold transition-colors"
                title="Exit interior and return to 3D campus exterior overview"
              >
                ✕ EXIT TO CAMPUS
              </button>
              <button
                onClick={() => setIsCutaway((prev) => !prev)}
                className="pill cursor-pointer hover:border-sky-400 text-sky-300 transition-colors"
                title={isCutaway ? 'Cutaway Plan mode: Ceiling removed. Click to enclose.' : 'Enclosed Room mode: Ceiling and lights visible.'}
              >
                {isCutaway ? 'PLAN CUTAWAY: ON' : 'ROOF: ENCLOSED'}
              </button>
            </div>
          ) : (
            <button
              onClick={() => handleEnterInterior('hod_office')}
              className="pill cursor-pointer hover:border-amber-400 text-amber-300 transition-colors flex items-center gap-1.5 font-bold"
              title="Explore South-East Radial Wing Ground Floor Interior: HOD Office, Classroom & Embedded Lab"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>SE WING INTERIOR (GF)</span>
            </button>
          )}

          <button className="pill" onClick={() => setMonitor('overview')}>Simulated data</button>
          <button className="pill" onClick={() => setReferenceModalOpen(true)}>View notes</button>
          <button
            onClick={handleTakeScreenshot}
            style={{
              background: '#e11d48',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '4px',
              fontFamily: 'Geist Mono',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              letterSpacing: '0.08em',
              transition: 'background 0.15s ease',
            }}
            className="hover:bg-rose-700 active:scale-95"
            title="Save campus snapshot"
          >
            Save PNG
          </button>
        </div>

        {/* Tactical Overlay Bottom */}
        <div className="overlay-bottom">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="pill">15.0931° N, 79.9926° E</div>
            <div className="pill" style={{ color: interiorActive ? '#facc15' : '#10b981' }}>
              {interiorActive ? (first?'SE · FLOOR 1 · PROPOSED':'INTERIOR: SE WING GF') : 'CAMPUS MODEL'}
            </div>
          </div>

          {/* View Switcher Bar (Adapts between Campus Presets and Interior Rooms) */}
          <div className="view-switcher">
            {interiorActive
              ? (first?FIRST_FLOOR:SOUTH_EAST_WING_ROOMS).map((room) => {
                  const isActive = activeRoomId === room.id;
                  const label = first ? (room.id==='first_plan'?'3D plan':room.name) :
                    room.id === 'floor_plan'
                      ? 'Floor Plan'
                      : room.id === 'hod_office'
                      ? 'HOD Suite'
                      : room.id === 'classroom_cr101'
                      ? 'CR-101'
                      : room.id === 'classroom_cr102'
                      ? 'CR-102'
                      : room.id === 'classroom_cr103'
                      ? 'CR-103'
                      : room.id === 'electronics_lab'
                      ? 'CR-104 / Lab'
                      : room.id === 'corridor_main'
                      ? 'Corridor'
                      : 'Staircase';

                  return (
                    <button
                      key={room.id}
                      onClick={() => setActiveRoomId(room.id)}
                      className={`v-btn ${isActive ? 'active' : ''}`}
                      title={room.description}
                    >
                      {label}
                    </button>
                  );
                })
              : CAMERA_PRESETS.map((preset) => {
                  const isActive = activePreset.id === preset.id;
                  const shortLabel =
                    preset.id === 'isometric'
                      ? 'Isometric'
                      : preset.id === 'topDown'
                      ? 'Masterplan'
                      : preset.id === 'frontEntrance'
                      ? 'Ceremonial'
                      : preset.id === 'swAngle'
                      ? 'Perspective'
                      : preset.id === 'neWorkshop'
                      ? 'Workshop'
                      : preset.id === 'eastAnnex'
                      ? 'Annex'
                      : preset.id === 'bikeParking'
                      ? 'Bike Parking'
                      : preset.label.split('(')[0].trim();

                  return (
                    <button
                      key={preset.id}
                      onClick={() => { setSelectedBuilding(null); setActivePreset({...preset}); }}
                      className={`v-btn ${isActive ? 'active' : ''}`}
                      title={preset.description}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
          </div>

          <div style={{ textAlign: 'right' }}>
            <p
              style={{
                fontFamily: 'Geist Mono',
                fontSize: '0.65rem',
                color: 'var(--ink-muted)',
              }}
            >
              {interiorActive ? 'TEMP: 24°C • CO₂: 412 PPM' : 'AQI: 34 (Good)'}
            </p>
            <p
              style={{
                fontFamily: 'Geist Mono',
                fontSize: '0.7rem',
                color: 'var(--accent)',
                fontWeight: 600,
              }}
            >
              {interiorActive ? (first?'COMPUTER LABS · SIMULATED':'ECE • SIMULATED') : 'SIMULATED'}
            </p>
          </div>
        </div>

        {/* 3D Orientation Compass & Scale Bar */}
        <CompassScaleOverlay />
        </>}
      </main>

      {/* Real-Time Campus Monitoring Dashboard & BMS Modal */}
      {monitor && <React.Suspense fallback={<div className="loading">Loading monitoring…</div>}>
      <CampusDashboard
        initialTab={monitor} scenario={scenario} setScenario={setScenario}
        isOpen onClose={() => setMonitor(null)}
        lightingMode={lightingMode}
        weatherEffect={weatherEffect}
        onSelectBuilding={handleFocusBuilding}
        showPedestrianFlow={showPedestrianFlow}
        onTogglePedestrianFlow={() => setShowPedestrianFlow((prev) => !prev)}
      /></React.Suspense>}

      {/* Reference Frames Inspection Modal */}
      {tool&&<React.Suspense fallback={<div className="loading">Loading campus tools…</div>}>
        <Advanced key={String(user?.id)+user?.role} page={tool} user={user} locate={locate} portal={()=>setPortal(true)}
          monitor={()=>setMonitor('alerts')} close={()=>{showTool(null);window.dispatchEvent(new Event('inbox-refresh'))}}/>
      </React.Suspense>}
      {portal && <Portal open={locate} user={user} setUser={setUser} close={()=>setPortal(false)}/>}
      <ReferenceViewerModal
        isOpen={referenceModalOpen}
        onClose={() => setReferenceModalOpen(false)}
      />
    </div>
    </CampusProvider>
  );
}

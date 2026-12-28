import { FIRST_FLOOR,isFirstFloor } from '../data/firstFloor';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BuildingInfo, CameraPreset, LightingMode, WeatherEffect, InteriorRoomId } from '../types/campus';
import { CAMPUS_BUILDINGS, CAMERA_PRESETS, SOUTH_EAST_WING_ROOMS } from '../data/campusData';
import { batchExterior, disposeScene } from './sceneResources';
import type { SouthEastWingInteriorController } from './SouthEastWingInterior3D';

interface Campus3DViewerProps {
  paused?: boolean;
  selectedBuilding: BuildingInfo | null;
  onSelectBuilding: (building: BuildingInfo | null) => void;
  floor?:number;
  activePreset: CameraPreset;
  lightingMode: LightingMode;
  weatherEffect?: WeatherEffect;
  showLabels: boolean;
  showSolarHeatmap: boolean;
  wireframe: boolean;
  isOrtho: boolean;
  showPedestrianFlow?: boolean;
  onTakeScreenshotReady?: (callback: () => void) => void;
  interiorActive?: boolean;
  activeRoomId?: InteriorRoomId | null;
  onSelectInteriorRoom?: (roomId: InteriorRoomId | null) => void;
  isCutaway?: boolean;
  onToggleCutaway?: () => void;
}

interface StudentEntity {
  mesh: THREE.Group;
  routeIndex: number;
  progress: number;
  speed: number;
  direction: number;
  offsetZ: number;
  walkCadence: number;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  isInside: boolean;
  doorWaitTime: number;
}

interface FlowPulseEntity {
  routeIndex: number;
  progress: number;
  speed: number;
}

export const Campus3DViewer: React.FC<Campus3DViewerProps> = ({
  paused = false,
  floor = 0,
  selectedBuilding,
  onSelectBuilding,
  activePreset,
  lightingMode,
  weatherEffect = 'clear',
  showLabels,
  showSolarHeatmap,
  wireframe,
  isOrtho,
  showPedestrianFlow = true,
  onTakeScreenshotReady,
  interiorActive = false,
  activeRoomId = null,
  onSelectInteriorRoom,
  isCutaway = true,
  onToggleCutaway,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // References for Three.js state
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const perspCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const isOrthoRef = useRef<boolean>(isOrtho);
  const solarPanelsRef = useRef<THREE.Mesh[]>([]);
  const windowMeshesRef = useRef<THREE.Mesh[]>([]);
  const buildingMeshesRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const lightsRef = useRef<{
    dirLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    ambientLight: THREE.AmbientLight;
    signLight: THREE.PointLight;
    entranceLight: THREE.PointLight;
  } | null>(null);
  const signMeshRef = useRef<THREE.Mesh | null>(null);
  const animFrameIdRef = useRef<number>(0);

  // Interior Digital Twin refs for South-East Radial Wing
  const interiorControllerRef = useRef<SouthEastWingInteriorController | null>(null);
  const wingSEUpperGroupRef = useRef<THREE.Group | null>(null);
  const wingSEGfShellGroupRef = useRef<THREE.Group | null>(null);

  // Keep isOrthoRef in sync
  useEffect(() => {
    isOrthoRef.current = isOrtho;
  }, [isOrtho]);

  // Keep weatherEffectRef in sync
  const weatherEffectRef = useRef<WeatherEffect>(weatherEffect);
  useEffect(() => {
    weatherEffectRef.current = weatherEffect;
  }, [weatherEffect]);

  // Weather system refs (Rain particles & Atmospheric Fog planes)
  const rainGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const rainMatRef = useRef<THREE.PointsMaterial | null>(null);
  const rainGroupRef = useRef<THREE.Group | null>(null);
  const rainSplashesRef = useRef<THREE.InstancedMesh | null>(null);
  const rainSplashesDataRef = useRef<{ x: number; z: number; scale: number; maxScale: number; speed: number }[]>([]);
  const fogPlanesGroupRef = useRef<THREE.Group | null>(null);
  const fogPlanesDataRef = useRef<{ mesh: THREE.Mesh; rotSpeed: number; driftX: number; driftZ: number; bound: number }[]>([]);
  const weatherMaterialsRef = useRef<{
    roadMat?: THREE.MeshStandardMaterial;
    turfMat?: THREE.MeshStandardMaterial;
  }>({});

  // Street lights refs (median road street lamps)
  const streetLightSourcesRef = useRef<THREE.PointLight[]>([]);
  const streetLightLensesRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const streetLightPuddlesRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const parkingDownlightsRef = useRef<{ light: THREE.PointLight; meshMat: THREE.MeshStandardMaterial }[]>([]);

  // Pedestrian flow refs
  const pedestrianGroupRef = useRef<THREE.Group | null>(null);
  const studentsRef = useRef<StudentEntity[]>([]);
  const flowPulsesMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const flowPulsesRef = useRef<FlowPulseEntity[]>([]);
  const pedestrianRoutesRef = useRef<THREE.CatmullRomCurve3[]>([]);


  // Camera lerp animation target
  const targetCamPos = useRef<THREE.Vector3>(new THREE.Vector3(...activePreset.position));
  const targetLookAt = useRef<THREE.Vector3>(new THREE.Vector3(...activePreset.target));
  const isTransitioning = useRef<boolean>(false);

  const pins = useRef(new Map<string, HTMLButtonElement>());
  const dirty = useRef(true);
  const suspended = useRef(paused);
  const visible=useRef(true);
  useEffect(()=>{
    if(!containerRef.current||typeof IntersectionObserver==='undefined')return;
    const watcher=new IntersectionObserver(([entry])=>{
      visible.current=entry.isIntersecting;
      if(visible.current)dirty.current=true;
    });
    watcher.observe(containerRef.current);
    return ()=>watcher.disconnect();
  },[]);
  const first=isFirstFloor(activeRoomId);
  const level=first?'first':'ground';
  const [interiors,setInteriors]=useState<Partial<Record<'first'|'ground',SouthEastWingInteriorController>>>({});
  const interiorReady=!!interiors[level];
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const drag = useRef({x: 0, y: 0});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    suspended.current = paused;
    dirty.current = true;
  }, [paused, showLabels, selectedBuilding, showSolarHeatmap, wireframe, isOrtho, showPedestrianFlow]);
  useEffect(() => {
    dirty.current = true;
    if (rendererRef.current) rendererRef.current.shadowMap.needsUpdate = true;
  }, [lightingMode, weatherEffect, interiorActive, isCutaway, interiorReady, level, showPedestrianFlow]);

  // 1. Initialize Scene & Three.js Canvas
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;
    
    // Robust dimension calculation with safe fallbacks
    const getContainerDims = () => {
      const el = containerRef.current;
      const w = el && el.clientWidth > 0 ? el.clientWidth : (window.innerWidth || 1200);
      const h = el && el.clientHeight > 0 ? el.clientHeight : (window.innerHeight || 800);
      return { width: Math.max(w, 320), height: Math.max(h, 240) };
    };

    const { width, height } = getContainerDims();

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0xdce7f0); // Daylight sky color
    scene.fog = new THREE.FogExp2(0xdce7f0, 0.0035);

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 650 ? 1.15 : 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;

    // Cameras
    const aspect = width / height;
    const perspCam = new THREE.PerspectiveCamera(aspect < 1.2 ? 48 : 38, aspect, 0.15, 600);
    perspCam.position.set(...activePreset.position).multiplyScalar(reduced ? 1 : 1.26);
    perspCam.position.y += reduced ? 0 : 24;
    perspCameraRef.current = perspCam;

    const frustumSize = 130;
    const orthoCam = new THREE.OrthographicCamera(
      (frustumSize * aspect) / -2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      frustumSize / -2,
      0.5,
      600
    );
    orthoCam.position.set(...activePreset.position);
    orthoCameraRef.current = orthoCam;

    // Orbit Controls
    const currentCam = isOrtho ? orthoCam : perspCam;
    const controls = new OrbitControls(currentCam, canvasRef.current);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // Don't dip below ground
    controls.minDistance = 15;
    controls.maxDistance = 240;
    controls.target.set(...activePreset.target);
    controls.update();
    controlsRef.current = controls;

    // Lights
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x445566, 0.85);
    hemiLight.position.set(0, 80, 0);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff6e8, 1.85);
    dirLight.position.set(70, 95, 60);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = width < 650 ? 1024 : 2048;
    dirLight.shadow.mapSize.height = width < 650 ? 1024 : 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 300;
    const d = 110;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0003;
    scene.add(dirLight);

    // Accent entrance & signage lights
    const signLight = new THREE.PointLight(0xff3333, 0.4, 25);
    signLight.position.set(0, 18, 16);
    scene.add(signLight);

    const entranceLight = new THREE.PointLight(0xffeedd, 0.8, 30);
    entranceLight.position.set(0, 4, 18);
    scene.add(entranceLight);

    lightsRef.current = { dirLight, hemiLight, ambientLight, signLight, entranceLight };

    // BUILD THE COMPLETE PBR VITS CAMPUS DIGITAL TWIN
    buildCampus(scene);

    batchExterior(scene);
    // Reuse the existing instanced PV surfaces. Their shared materials survive batching.
    const panels:THREE.Mesh[]=[];
    scene.traverse(node=>{
      if(node instanceof THREE.Mesh&&node.material?.name==='solar_plant')panels.push(node);
    });
    solarPanelsRef.current=panels;
    const invalidate = () => { dirty.current = true; };
    controls.addEventListener('change', invalidate);
    controls.addEventListener('start', () => { isTransitioning.current = false; });
    const tempPos = new THREE.Vector3(), tempTan = new THREE.Vector3(), tempNorm = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(0, 0, 1);
    const dummy = new THREE.Object3D(), dummyS = new THREE.Object3D();
    let last = performance.now(), elapsedTime = 0;
    const animate = (now: number) => {
      animFrameIdRef.current = requestAnimationFrame(animate);
      if (suspended.current || !visible.current || document.hidden) return;
      const moving = isTransitioning.current || dirty.current;
      const indoors = interiorControllerRef.current?.interiorGroup.visible && !!interiorControllerRef.current.update;
      if (!moving && (!indoors || reduced) && !pedestrianGroupRef.current?.visible && weatherEffectRef.current === 'clear') return;
      if (!moving && now - last < 32) return;
      const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.08);
      last = now;
      elapsedTime += dt;
      const alpha = reduced ? 1 : 1 - Math.exp(-7 * dt);
      // Smooth camera transition if active
      if (isTransitioning.current) {
        const activeCam = isOrthoRef.current ? orthoCameraRef.current : perspCameraRef.current;
        if (activeCam) {
          activeCam.position.lerp(targetCamPos.current, alpha);
          controls.target.lerp(targetLookAt.current, alpha);

          if (
            activeCam.position.distanceTo(targetCamPos.current) < 0.2 &&
            controls.target.distanceTo(targetLookAt.current) < 0.2
          ) {
            activeCam.position.copy(targetCamPos.current);
            controls.target.copy(targetLookAt.current);
            isTransitioning.current = false;
          }
        }
      }

      if (indoors && !reduced) interiorControllerRef.current?.update?.(dt);
      if (pedestrianGroupRef.current?.visible) {
        const routes = pedestrianRoutesRef.current;
        // 1. Update Student Pedestrian Figures along routes (doors and gates only!)
        studentsRef.current.forEach((student) => {
          const route = routes[student.routeIndex];
          if (!route) return;

          // If student is inside building past the entrance doorway
          if (student.isInside) {
            student.doorWaitTime -= dt;
            student.mesh.visible = false; // Inside building / classroom

            if (student.doorWaitTime <= 0) {
              // Student exits through the entrance doorway back out onto the pathway
              student.isInside = false;
              student.direction = -student.direction; // Walk out in opposite direction
              student.mesh.visible = true;
            }
            return;
          }

          // Advance along outdoor pathway
          student.progress += student.speed * student.direction * dt;

          // Check if reaching entrance doorway threshold (t >= 0.985 or t <= 0.015)
          if (student.progress >= 0.985) {
            student.progress = 0.985;
            // Step across the entrance portal threshold into the building
            student.isInside = true;
            student.doorWaitTime = 2.0 + Math.random() * 3.0; // 2 to 5 seconds inside building
            student.mesh.visible = false;
            return;
          } else if (student.progress <= 0.015) {
            student.progress = 0.015;
            // Step across the entrance portal or campus main gates
            student.isInside = true;
            student.doorWaitTime = 2.0 + Math.random() * 3.0;
            student.mesh.visible = false;
            return;
          }

          student.mesh.visible = true;

          route.getPointAt(student.progress, tempPos);
          route.getTangentAt(student.progress, tempTan);
          if (tempTan.lengthSq() > 0.0001) {
            tempTan.normalize();
          } else {
            tempTan.set(1, 0, 0);
          }

          // Apply lateral offset perpendicular to curve
          tempNorm.crossVectors(tempTan, upVec).normalize();
          tempPos.addScaledVector(tempNorm, student.offsetZ);

          student.mesh.position.set(tempPos.x, tempPos.y, tempPos.z);

          // Rotate figure to face motion direction
          const forward = tempTan.multiplyScalar(student.direction);
          if (forward.lengthSq() > 0.0001) {
            student.mesh.lookAt(tempPos.x + forward.x, tempPos.y, tempPos.z + forward.z);
          }

          // Realistic walking gait: subtle footstep vertical bob & limb swings
          const gaitPhase = elapsedTime * 8.5 * student.walkCadence;
          student.mesh.position.y = tempPos.y + Math.abs(Math.sin(gaitPhase)) * 0.035;

          const swing = Math.sin(gaitPhase);
          student.legL.rotation.x = swing * 0.45;
          student.legR.rotation.x = -swing * 0.45;
          student.armL.rotation.x = -swing * 0.38;
          student.armR.rotation.x = swing * 0.38;
        });

        // 2. Update Traffic Flow Streams / Luminous Pulses
        if (flowPulsesMeshRef.current) {
          const instMesh = flowPulsesMeshRef.current;


          flowPulsesRef.current.forEach((pulse, idx) => {
            const route = routes[pulse.routeIndex];
            if (!route) return;

            pulse.progress = (pulse.progress + pulse.speed * dt) % 1.0;
            route.getPointAt(pulse.progress, tempPos);
            route.getTangentAt(pulse.progress, tempTan);
            if (tempTan.lengthSq() > 0.0001) {
              tempTan.normalize();
            } else {
              tempTan.set(0, 0, 1);
            }

            dummy.position.set(tempPos.x, tempPos.y + 0.05, tempPos.z);
            dummy.quaternion.setFromUnitVectors(axis, tempTan);

            // Subtle scale breathing
            const pulseScale = 1.0 + 0.3 * Math.sin(elapsedTime * 4 + idx * 0.25);
            dummy.scale.set(1.0, 1.0, pulseScale);
            dummy.updateMatrix();

            instMesh.setMatrixAt(idx, dummy.matrix);
          });

          instMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // Update Dynamic Weather Effects (Falling Rain & Drifting Fog)
      const curWeather = weatherEffectRef.current;
      if (curWeather === 'rain' && rainGeoRef.current && rainSplashesRef.current) {
        const positions = rainGeoRef.current.attributes.position.array as Float32Array;
        const count = 4200;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          positions[i3 + 1] -= dt * 42; // Falling down
          positions[i3 + 0] += dt * 3.8; // Wind X slant
          positions[i3 + 2] += dt * 1.8; // Wind Z slant

          if (positions[i3 + 1] < 0.26) {
            positions[i3 + 1] = 52 + Math.random() * 8;
            positions[i3 + 0] = (Math.random() - 0.5) * 220;
            positions[i3 + 2] = (Math.random() - 0.5) * 220;
          }
        }
        rainGeoRef.current.attributes.position.needsUpdate = true;

        // Ground splash ripples
        const sMesh = rainSplashesRef.current;

        rainSplashesDataRef.current.forEach((sp, sIdx) => {
          sp.scale += sp.speed * dt;
          if (sp.scale >= sp.maxScale) {
            sp.scale = 0.1;
            sp.x = (Math.random() - 0.5) * 190;
            sp.z = (Math.random() - 0.5) * 190;
          }
          dummyS.position.set(sp.x, 0.285, sp.z);
          dummyS.scale.set(sp.scale, 1, sp.scale);
          dummyS.updateMatrix();
          sMesh.setMatrixAt(sIdx, dummyS.matrix);
        });
        sMesh.instanceMatrix.needsUpdate = true;
      }

      // Volumetric rolling mist planes drifting across campus
      if (fogPlanesGroupRef.current && (curWeather === 'fog' || curWeather === 'rain')) {
        fogPlanesDataRef.current.forEach((fp) => {
          fp.mesh.rotation.y += fp.rotSpeed * dt;
          fp.mesh.position.x += fp.driftX * dt;
          fp.mesh.position.z += fp.driftZ * dt;
          if (Math.abs(fp.mesh.position.x) > fp.bound) {
            fp.mesh.position.x = -Math.sign(fp.mesh.position.x) * fp.bound * 0.95;
          }
          if (Math.abs(fp.mesh.position.z) > fp.bound) {
            fp.mesh.position.z = -Math.sign(fp.mesh.position.z) * fp.bound * 0.95;
          }
        });
      }

      const project = dirty.current || isTransitioning.current;
      dirty.current = false;
      controls.update();

      const renderCam = isOrthoRef.current ? orthoCameraRef.current : perspCameraRef.current;
      if (renderCam) {
        renderer.render(scene, renderCam);
        if ((project || dirty.current) && pins.current.size) {
          updateHotspotProjections(renderCam, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
        }
      }
    };
    animFrameIdRef.current = requestAnimationFrame(animate);

    // Handle Window & Container Resize
    const applyResize = (newW: number, newH: number) => {
      if (!rendererRef.current) return;
      invalidate();
      const safeW = Math.max(newW, 1);
      const safeH = Math.max(newH, 1);
      const newAspect = safeW / safeH;

      rendererRef.current.setSize(safeW, safeH, false);

      if (perspCameraRef.current) {
        perspCameraRef.current.aspect = newAspect;
        perspCameraRef.current.fov = newAspect < 1.2 ? 48 : 38;
        perspCameraRef.current.updateProjectionMatrix();
      }

      if (orthoCameraRef.current) {
        orthoCameraRef.current.left = (-frustumSize * newAspect) / 2;
        orthoCameraRef.current.right = (frustumSize * newAspect) / 2;
        orthoCameraRef.current.top = frustumSize / 2;
        orthoCameraRef.current.bottom = -frustumSize / 2;
        orthoCameraRef.current.updateProjectionMatrix();
      }
    };

    const handleWindowResize = () => {
      if (!containerRef.current) return;
      applyResize(containerRef.current.clientWidth || window.innerWidth, containerRef.current.clientHeight || window.innerHeight);
    };

    window.addEventListener('resize', handleWindowResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cr = entry.contentRect;
          if (cr.width > 0 && cr.height > 0) {
            applyResize(cr.width, cr.height);
          }
        }
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      controls.dispose();
      disposeScene(scene);
      window.removeEventListener('resize', handleWindowResize);
      if (resizeObserver) resizeObserver.disconnect();
      cancelAnimationFrame(animFrameIdRef.current);
      renderer.dispose();
    };
  }, []);

  // 2. Build the Reconstructed 3D Campus Models
  const buildCampus = (scene: THREE.Scene) => {
    // Reset lighting hardware collections
    streetLightSourcesRef.current = [];
    streetLightLensesRef.current = [];
    streetLightPuddlesRef.current = [];
    parkingDownlightsRef.current = [];

    // ----------------------------------------------------
    // BASE TERRAIN, ROADS, QUADRANGLE LAWNS & HARDSCAPES
    // ----------------------------------------------------
    const campusGroup = new THREE.Group();
    campusGroup.name = 'campus_root';
    scene.add(campusGroup);

    // Outer landscape earth plane
    const groundGeo = new THREE.PlaneGeometry(280, 280);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x6e7d69,
      roughness: 0.95,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    campusGroup.add(ground);

    // Inner Campus Boundary Turf/Plaza (190m x 190m)
    const turfGeo = new THREE.BoxGeometry(192, 0.4, 192);
    const turfMat = new THREE.MeshStandardMaterial({
      color: 0x487a38, // lush green lawn
      roughness: 0.88,
      metalness: 0.02
    });
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.position.set(0, 0, 0);
    turf.receiveShadow = true;
    campusGroup.add(turf);

    // ----------------------------------------------------
    // ROADS & DRIVES (Accurate Layout from Frame 01 & 08)
    // ----------------------------------------------------
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x32353b, // dark asphalt
      roughness: 0.8,
      metalness: 0.1
    });
    weatherMaterialsRef.current = { roadMat, turfMat };

    // 1. South Front Driveway Loop with Curved Corners
    const frontRoadGroup = new THREE.Group();
    // Horizontal main entrance street
    const frontEastWestRoad = new THREE.Mesh(new THREE.BoxGeometry(175, 0.45, 11), roadMat);
    frontEastWestRoad.position.set(0, 0.05, 78);
    frontEastWestRoad.receiveShadow = true;
    frontRoadGroup.add(frontEastWestRoad);

    // Curving approach road loop in front of wings
    const loopCrossRoad = new THREE.Mesh(new THREE.BoxGeometry(150, 0.45, 9), roadMat);
    loopCrossRoad.position.set(0, 0.05, 50);
    loopCrossRoad.receiveShadow = true;
    frontRoadGroup.add(loopCrossRoad);

    // East boundary avenue (running parallel to linear block)
    const eastAvenue = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 175), roadMat);
    eastAvenue.position.set(78, 0.05, 0);
    eastAvenue.receiveShadow = true;
    frontRoadGroup.add(eastAvenue);

    // West boundary avenue
    const westAvenue = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 175), roadMat);
    westAvenue.position.set(-78, 0.05, 0);
    westAvenue.receiveShadow = true;
    frontRoadGroup.add(westAvenue);

    // North rear service road
    const northRoad = new THREE.Mesh(new THREE.BoxGeometry(175, 0.45, 9), roadMat);
    northRoad.position.set(0, 0.05, -78);
    northRoad.receiveShadow = true;
    frontRoadGroup.add(northRoad);

    // Connectors forming the circular loop around front quad
    const eastLoopConnector = new THREE.Mesh(new THREE.BoxGeometry(9, 0.45, 36), roadMat);
    eastLoopConnector.position.set(65, 0.05, 64);
    eastLoopConnector.rotation.y = -Math.PI / 6;
    eastLoopConnector.receiveShadow = true;
    frontRoadGroup.add(eastLoopConnector);

    const westLoopConnector = new THREE.Mesh(new THREE.BoxGeometry(9, 0.45, 36), roadMat);
    westLoopConnector.position.set(-65, 0.05, 64);
    westLoopConnector.rotation.y = Math.PI / 6;
    westLoopConnector.receiveShadow = true;
    frontRoadGroup.add(westLoopConnector);

    campusGroup.add(frontRoadGroup);

    // ----------------------------------------------------
    // DEDICATED STUDENT TWO-WHEELER BIKE PARKING BAYS
    // Located at both Left (West) and Right (East) sides of the first black road (z = 78)
    // EXCLUSIVELY FOR BIKES & SCOOTERS ONLY
    // ----------------------------------------------------
    const bikeGroup = new THREE.Group();
    bikeGroup.name = 'bike_parking_network';
    campusGroup.add(bikeGroup);

    const bikeMetalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.3,
    });
    const bikeChromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.15,
    });
    const bikeTireMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.9,
      metalness: 0.1,
    });
    const bikeSeatMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.85,
    });
    const bikeHeadlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    const bikeTaillightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.4,
    });

    const createMotorcycleModel = (tankColor: number) => {
      const bike = new THREE.Group();
      const tankMat = new THREE.MeshStandardMaterial({
        color: tankColor,
        roughness: 0.35,
        metalness: 0.45,
      });

      // Front wheel
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.09, 12), bikeTireMat);
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(0, 0.32, 0.65);
      frontWheel.castShadow = true;
      bike.add(frontWheel);

      const frontRim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.095, 8), bikeChromeMat);
      frontRim.rotation.z = Math.PI / 2;
      frontRim.position.set(0, 0.32, 0.65);
      bike.add(frontRim);

      // Rear wheel
      const rearWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.11, 12), bikeTireMat);
      rearWheel.rotation.z = Math.PI / 2;
      rearWheel.position.set(0, 0.32, -0.65);
      rearWheel.castShadow = true;
      bike.add(rearWheel);

      const rearRim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.115, 8), bikeChromeMat);
      rearRim.rotation.z = Math.PI / 2;
      rearRim.position.set(0, 0.32, -0.65);
      bike.add(rearRim);

      // Frame / Engine block
      const engine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.45), bikeMetalMat);
      engine.position.set(0, 0.38, 0);
      engine.castShadow = true;
      bike.add(engine);

      // Forks
      const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), bikeChromeMat);
      forkL.position.set(-0.08, 0.52, 0.52);
      forkL.rotation.x = -0.3;
      bike.add(forkL);
      const forkR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), bikeChromeMat);
      forkR.position.set(0.08, 0.52, 0.52);
      forkR.rotation.x = -0.3;
      bike.add(forkR);

      // Fuel Tank
      const tank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.52), tankMat);
      tank.position.set(0, 0.68, 0.18);
      tank.castShadow = true;
      bike.add(tank);

      // Dual Seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.62), bikeSeatMat);
      seat.position.set(0, 0.70, -0.32);
      seat.castShadow = true;
      bike.add(seat);

      // Handlebars
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), bikeChromeMat);
      handlebar.rotation.z = Math.PI / 2;
      handlebar.position.set(0, 0.88, 0.42);
      bike.add(handlebar);

      // Grips
      const gripL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), bikeSeatMat);
      gripL.rotation.z = Math.PI / 2;
      gripL.position.set(-0.26, 0.88, 0.42);
      bike.add(gripL);
      const gripR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), bikeSeatMat);
      gripR.rotation.z = Math.PI / 2;
      gripR.position.set(0.26, 0.88, 0.42);
      bike.add(gripR);

      // Mirrors
      const mirrorL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8), bikeChromeMat);
      mirrorL.position.set(-0.30, 0.98, 0.40);
      bike.add(mirrorL);
      const mirrorR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8), bikeChromeMat);
      mirrorR.position.set(0.30, 0.98, 0.40);
      bike.add(mirrorR);

      // Headlight
      const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 8), bikeHeadlightMat);
      headlight.rotation.x = Math.PI / 2;
      headlight.position.set(0, 0.78, 0.64);
      bike.add(headlight);

      // Exhaust pipe
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.85, 8), bikeChromeMat);
      exhaust.rotation.x = Math.PI / 2 - 0.15;
      exhaust.position.set(0.16, 0.26, -0.28);
      bike.add(exhaust);

      // Tail lamp
      const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.04), bikeTaillightMat);
      taillight.position.set(0, 0.68, -0.66);
      bike.add(taillight);

      bike.rotation.z = 0.08;
      return bike;
    };

    const createScooterModel = (bodyColor: number) => {
      const scooter = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.32,
        metalness: 0.25,
      });

      // Front wheel
      const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), bikeTireMat);
      frontWheel.rotation.z = Math.PI / 2;
      frontWheel.position.set(0, 0.24, 0.60);
      scooter.add(frontWheel);

      // Rear wheel
      const rearWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 12), bikeTireMat);
      rearWheel.rotation.z = Math.PI / 2;
      rearWheel.position.set(0, 0.24, -0.55);
      scooter.add(rearWheel);

      // Apron
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.16), bodyMat);
      apron.position.set(0, 0.55, 0.44);
      apron.rotation.x = -0.25;
      apron.castShadow = true;
      scooter.add(apron);

      // Floorboard
      const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.42), bikeSeatMat);
      floorboard.position.set(0, 0.26, 0.05);
      scooter.add(floorboard);

      // Rear body
      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.38, 0.65), bodyMat);
      rearBody.position.set(0, 0.45, -0.32);
      rearBody.castShadow = true;
      scooter.add(rearBody);

      // Seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.64), bikeSeatMat);
      seat.position.set(0, 0.68, -0.28);
      scooter.add(seat);

      // Handlebar console & headlamp
      const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.16), bodyMat);
      consoleMesh.position.set(0, 0.88, 0.36);
      scooter.add(consoleMesh);

      const headlamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.04), bikeHeadlightMat);
      headlamp.position.set(0, 0.88, 0.45);
      scooter.add(headlamp);

      // Tail lamp
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.08, 0.04), bikeTaillightMat);
      tail.position.set(0, 0.56, -0.66);
      scooter.add(tail);

      scooter.rotation.z = 0.07;
      return scooter;
    };

    const createBikeParkingBay = (side: 'left' | 'right') => {
      const bayGroup = new THREE.Group();
      const isLeft = side === 'left';
      const bayId = isLeft ? 'parking_bike_west' : 'parking_bike_east';
      bayGroup.name = bayId;
      buildingMeshesRef.current.set(bayId, bayGroup);

      const centerX = isLeft ? -38 : 38;
      const centerZ = 69.5;
      const bayLength = 48.0;
      const bayDepth = 6.2;

      // 1. Base Paved Parking Asphalt Slab
      const slabMat = new THREE.MeshStandardMaterial({
        color: 0x24272c,
        roughness: 0.85,
        metalness: 0.1,
      });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(bayLength, 0.46, bayDepth), slabMat);
      slab.position.set(centerX, 0.05, centerZ);
      slab.receiveShadow = true;
      bayGroup.add(slab);

      // Curb border along road edge (z = 72.5) with safety yellow paint
      const curbYellowMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.6,
      });
      const curb = new THREE.Mesh(new THREE.BoxGeometry(bayLength, 0.50, 0.3), curbYellowMat);
      curb.position.set(centerX, 0.07, centerZ + bayDepth / 2);
      curb.receiveShadow = true;
      bayGroup.add(curb);

      // 2. White Painted Angled Stall Lines (Slanted for easy motorcycle parking)
      const lineMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.4,
      });
      const numStalls = 30;
      const stallSpacing = bayLength / numStalls;
      for (let i = 0; i <= numStalls; i++) {
        const lineX = centerX - bayLength / 2 + i * stallSpacing;
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4.4), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = 0.32;
        line.position.set(lineX, 0.285, centerZ);
        line.receiveShadow = true;
        bayGroup.add(line);
      }

      // 3. Overhead Weatherproof Steel Cantilever Parking Canopies
      const canopyGroup = new THREE.Group();
      bayGroup.add(canopyGroup);

      const poleMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.7,
        roughness: 0.4,
      });
      const roofBlueMat = new THREE.MeshStandardMaterial({
        color: 0x1d70b8, // Signature Architectural Blue
        metalness: 0.4,
        roughness: 0.35,
        side: THREE.DoubleSide,
      });
      const rafterMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.8,
        roughness: 0.3,
      });

      // Steel support columns along back edge
      const numPoles = 7;
      const poleSpacing = (bayLength - 4) / (numPoles - 1);
      for (let p = 0; p < numPoles; p++) {
        const poleX = centerX - (bayLength - 4) / 2 + p * poleSpacing;
        const poleZ = centerZ - bayDepth / 2 + 0.4;

        // Upright column
        const column = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 8), poleMat);
        column.position.set(poleX, 1.6 + 0.28, poleZ);
        column.castShadow = true;
        canopyGroup.add(column);

        // Cantilever forward-sloping rafter arm
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 5.6), rafterMat);
        rafter.position.set(poleX, 3.2 + 0.28, centerZ);
        rafter.rotation.x = -0.06;
        rafter.castShadow = true;
        canopyGroup.add(rafter);

        // Diagonal knee brace
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), rafterMat);
        brace.position.set(poleX, 2.7 + 0.28, poleZ + 0.6);
        brace.rotation.x = -Math.PI / 4;
        canopyGroup.add(brace);
      }

      // Curved / Arched Corrugated Canopy Roof Panel (Blue color)
      const roofShape = new THREE.Shape();
      roofShape.moveTo(0, 0);
      roofShape.quadraticCurveTo(bayDepth / 2, 0.35, bayDepth, 0.08);
      roofShape.lineTo(bayDepth, -0.04);
      roofShape.quadraticCurveTo(bayDepth / 2, 0.25, 0, -0.08);
      roofShape.closePath();

      const roofExtrudeSettings = {
        steps: 1,
        depth: bayLength + 0.6,
        bevelEnabled: false,
      };
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, roofExtrudeSettings);
      roofGeo.center();
      const roofMesh = new THREE.Mesh(roofGeo, roofBlueMat);
      roofMesh.position.set(centerX, 3.35 + 0.28, centerZ);
      roofMesh.rotation.y = Math.PI / 2;
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      canopyGroup.add(roofMesh);

      // Fascia Signboard running along the front edge of the canopy
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 1024;
      signCanvas.height = 128;
      const sCtx = signCanvas.getContext('2d')!;
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, 1024, 128);
      sCtx.fillStyle = '#1d70b8';
      sCtx.fillRect(0, 0, 1024, 16);
      sCtx.fillRect(0, 112, 1024, 16);

      sCtx.fillStyle = '#f8fafc';
      sCtx.font = 'bold 36px "Segoe UI", Arial, sans-serif';
      sCtx.textAlign = 'center';
      sCtx.textBaseline = 'middle';
      const sideText = isLeft ? 'WEST BAY' : 'EAST BAY';
      sCtx.fillText(`PBR VITS • TWO-WHEELER PARKING ONLY • BIKES & SCOOTERS (${sideText})`, 512, 64);

      const signTex = new THREE.CanvasTexture(signCanvas);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(16.0, 1.2),
        new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.3,
          metalness: 0.1,
          emissive: 0x112233,
          emissiveIntensity: 0.3,
        })
      );
      signMesh.position.set(centerX, 3.4 + 0.28, centerZ + bayDepth / 2 + 0.1);
      canopyGroup.add(signMesh);

      // Entrance Totem Board at the roadside entry
      const totemPost = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), poleMat);
      totemPost.position.set(centerX + (isLeft ? 22 : -22), 1.3 + 0.28, centerZ + bayDepth / 2 + 0.4);
      bayGroup.add(totemPost);

      const totemBoardCanvas = document.createElement('canvas');
      totemBoardCanvas.width = 256;
      totemBoardCanvas.height = 384;
      const tCtx = totemBoardCanvas.getContext('2d')!;
      tCtx.fillStyle = '#1e3a8a';
      tCtx.fillRect(0, 0, 256, 384);
      tCtx.strokeStyle = '#38bdf8';
      tCtx.lineWidth = 8;
      tCtx.strokeRect(8, 8, 240, 368);

      tCtx.fillStyle = '#ffffff';
      tCtx.font = 'bold 72px Arial, sans-serif';
      tCtx.textAlign = 'center';
      tCtx.fillText('P', 128, 90);

      tCtx.fillStyle = '#38bdf8';
      tCtx.font = 'bold 24px Arial, sans-serif';
      tCtx.fillText('BIKES ONLY', 128, 140);

      tCtx.fillStyle = '#f8fafc';
      tCtx.font = 'bold 18px Arial, sans-serif';
      tCtx.fillText('TWO-WHEELERS', 128, 190);
      tCtx.fillText('STUDENTS & STAFF', 128, 220);

      tCtx.fillStyle = '#ef4444';
      tCtx.font = 'bold 16px Arial, sans-serif';
      tCtx.fillText('NO CARS', 128, 270);

      const totemTex = new THREE.CanvasTexture(totemBoardCanvas);
      const totemBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.8, 0.08),
        new THREE.MeshStandardMaterial({ map: totemTex, roughness: 0.3 })
      );
      totemBoard.position.set(centerX + (isLeft ? 22 : -22), 2.1 + 0.28, centerZ + bayDepth / 2 + 0.4);
      bayGroup.add(totemBoard);

      // 4. Populate Parked Motorcycles, Commuter Bikes & Scooters
      const bikeColors = [
        0xd90429, // Crimson Red
        0x1d70b8, // Cobalt Blue
        0x18181b, // Midnight Black
        0xd1d5db, // Metallic Silver
        0xf59e0b, // Amber Orange
        0x059669, // Forest Green
        0xffffff, // Pearl White
        0x0284c7, // Sky Blue
        0x7c3aed, // Royal Purple
      ];

      const numBikes = 22;
      for (let b = 0; b < numBikes; b++) {
        const bx = centerX - (bayLength - 6) / 2 + b * ((bayLength - 6) / (numBikes - 1));
        const bz = centerZ - 0.4 + (b % 2 === 0 ? 0.35 : -0.35);
        const color = bikeColors[b % bikeColors.length];

        const isScooter = b % 3 === 1;
        const vehicle = isScooter ? createScooterModel(color) : createMotorcycleModel(color);

        vehicle.position.set(bx, 0.285, bz);
        vehicle.rotation.y = Math.PI + 0.18 + ((b % 5) - 2) * 0.05;

        // Bake fixed vehicle transforms so repeated parts can share a draw call.
        vehicle.updateMatrix();
        for (const part of [...vehicle.children]) {
          part.applyMatrix4(vehicle.matrix);
          bayGroup.add(part);
        }
      }

      // 5. Stainless Steel Bicycle Hoop Racks on inner end of bay
      const rackMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.9,
        roughness: 0.2,
      });
      const rackStartX = isLeft ? centerX + bayLength / 2 - 3.5 : centerX - bayLength / 2 + 1.0;
      for (let r = 0; r < 4; r++) {
        const rx = rackStartX + (isLeft ? -r * 0.9 : r * 0.9);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 8, 16, Math.PI), rackMat);
        hoop.rotation.y = Math.PI / 2;
        hoop.position.set(rx, 0.38 + 0.285, centerZ - 1.8);
        bayGroup.add(hoop);
      }

      // 6. Weatherproof LED Canopy Downlights (Illuminated at Dusk & Dark Mode)
      for (let cl = 0; cl < 4; cl++) {
        const clX = centerX - (bayLength - 8) / 2 + cl * ((bayLength - 8) / 3);
        const clZ = centerZ + 0.2;

        const lampFixture = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.08, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
        );
        lampFixture.position.set(clX, 3.28 + 0.28, clZ);
        canopyGroup.add(lampFixture);

        const lampLensMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.2,
          emissive: 0x000000,
          emissiveIntensity: 0,
        });
        const lampLens = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 0.02, 0.14),
          lampLensMat
        );
        lampLens.position.set(clX, 3.24 + 0.28, clZ);
        canopyGroup.add(lampLens);

        const canopyLight = new THREE.PointLight(0xffeedd, 0, 14, 1.5);
        canopyLight.position.set(clX, 3.1 + 0.28, clZ);
        canopyGroup.add(canopyLight);

        parkingDownlightsRef.current.push({
          light: canopyLight,
          meshMat: lampLensMat,
        });
      }

      // 7. Paved Entrance Apron from First Black Road (z=78) into Bike Bay (z=69.5)
      const apronMat = new THREE.MeshStandardMaterial({
        color: 0x2b2e34,
        roughness: 0.8,
        metalness: 0.1,
      });
      const entranceApronX = isLeft ? centerX + 18 : centerX - 18;
      const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.46, 5.0), apronMat);
      apronMesh.position.set(entranceApronX, 0.05, 74.5);
      apronMesh.receiveShadow = true;
      bayGroup.add(apronMesh);

      // Yellow curb ramps on either side of entrance apron
      const curbRampL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.50, 5.0), curbYellowMat);
      curbRampL.position.set(entranceApronX - 3.6, 0.07, 74.5);
      bayGroup.add(curbRampL);
      const curbRampR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.50, 5.0), curbYellowMat);
      curbRampR.position.set(entranceApronX + 3.6, 0.07, 74.5);
      bayGroup.add(curbRampR);

      // Painted Road Stencil on First Black Road: "BIKES ONLY"
      const stencilCanvas = document.createElement('canvas');
      stencilCanvas.width = 512;
      stencilCanvas.height = 128;
      const stCtx = stencilCanvas.getContext('2d')!;
      stCtx.fillStyle = 'rgba(0,0,0,0)';
      stCtx.clearRect(0, 0, 512, 128);
      stCtx.fillStyle = '#f8fafc';
      stCtx.font = 'bold 36px Arial, sans-serif';
      stCtx.textAlign = 'center';
      stCtx.textBaseline = 'middle';
      const arrowText = isLeft ? '◄ TWO-WHEELERS ONLY • BIKES' : 'BIKES • TWO-WHEELERS ONLY ►';
      stCtx.fillText(arrowText, 256, 64);
      const stencilTex = new THREE.CanvasTexture(stencilCanvas);
      const stencilMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(8.5, 2.1),
        new THREE.MeshStandardMaterial({
          map: stencilTex,
          transparent: true,
          roughness: 0.6,
          depthWrite: false,
        })
      );
      stencilMesh.rotation.x = -Math.PI / 2;
      stencilMesh.position.set(entranceApronX, 0.282, 77.2);
      bayGroup.add(stencilMesh);

      bikeGroup.add(bayGroup);
      return bayGroup;
    };

    createBikeParkingBay('left');
    createBikeParkingBay('right');

    // ----------------------------------------------------
    // COMPREHENSIVE ROAD MEDIAN STREET LIGHTS NETWORK
    // Located down the middle of roads (z=78, z=50, x=-78, x=+78, z=-78)
    // Automatically illuminated at Dusk (goldenHour) and Dark Mode (duskNight)
    // ----------------------------------------------------
    const streetLightsMasterGroup = new THREE.Group();
    streetLightsMasterGroup.name = 'campus_street_lights_network';
    campusGroup.add(streetLightsMasterGroup);

    // Canvas texture for circular luminous puddle pooling onto asphalt
    const puddleCanvas = document.createElement('canvas');
    puddleCanvas.width = 256;
    puddleCanvas.height = 256;
    const pCtx = puddleCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(128, 128, 6, 128, 128, 126);
    pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    pGrad.addColorStop(0.25, 'rgba(255, 240, 200, 0.7)');
    pGrad.addColorStop(0.65, 'rgba(255, 205, 130, 0.22)');
    pGrad.addColorStop(1, 'rgba(255, 180, 80, 0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 256, 256);
    const roadLightPuddleTex = new THREE.CanvasTexture(puddleCanvas);

    // Common materials for street light hardware
    const streetPoleMat = new THREE.MeshStandardMaterial({
      color: 0x22262d, // Dark anthracite architectural steel
      metalness: 0.88,
      roughness: 0.25,
    });
    const streetBaseConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x475569, // Reinforced concrete median plinth
      roughness: 0.85,
      metalness: 0.1,
    });
    const curbHazardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, // Amber reflective safety stripe
      roughness: 0.5,
    });
    const luminaireHousingMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      metalness: 0.9,
      roughness: 0.2,
    });

    // Helper to build a dual-cantilever architectural street light pole at the middle of any road
    const createMedianStreetLight = (
      x: number,
      y: number,
      z: number,
      orientation: 'east-west' | 'north-south',
      hasPointLight: boolean = false
    ) => {
      const poleGroup = new THREE.Group();
      poleGroup.position.set(x, y, z);

      const isEW = orientation === 'east-west';
      // 1. Concrete Median Safety Plinth Island
      const plinthGeo = new THREE.BoxGeometry(
        isEW ? 1.6 : 0.65,
        0.28,
        isEW ? 0.65 : 1.6
      );
      const plinth = new THREE.Mesh(plinthGeo, streetBaseConcreteMat);
      plinth.position.y = 0.14 + 0.20; // 0.34m elevation (resting firmly on road median)
      plinth.receiveShadow = true;
      poleGroup.add(plinth);

      // Yellow/black reflective safety bumper collar on base
      const collarGeo = new THREE.BoxGeometry(
        isEW ? 1.62 : 0.67,
        0.08,
        isEW ? 0.67 : 1.62
      );
      const collar = new THREE.Mesh(collarGeo, curbHazardMat);
      collar.position.y = 0.22 + 0.20;
      poleGroup.add(collar);

      // 2. Heavy Steel Mounting Flange & Base Anchor
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 12), streetPoleMat);
      flange.position.y = 0.28 + 0.20;
      poleGroup.add(flange);

      // 3. Main Modern Tapered Street Light Pole (6.2m high)
      const poleHeight = 6.2;
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.125, poleHeight, 12),
        streetPoleMat
      );
      mast.position.y = 0.28 + 0.20 + poleHeight / 2;
      mast.castShadow = true;
      poleGroup.add(mast);

      // Pole decorative top finial cap
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.22, 12), streetPoleMat);
      finial.position.y = 0.28 + 0.20 + poleHeight + 0.11;
      poleGroup.add(finial);

      // 4. Dual Cantilever Curved Outreach Arms & LED Luminaires
      const armLength = 1.9;
      const armElevation = 0.28 + 0.20 + poleHeight - 0.2;
      const armOffsets = [-armLength, armLength];

      armOffsets.forEach((offset) => {
        const armGroup = new THREE.Group();
        armGroup.position.set(0, armElevation, 0);

        const armBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.05, Math.abs(offset), 8),
          streetPoleMat
        );
        armBeam.castShadow = true;

        if (isEW) {
          // Roads running East-West: arms reach North (-Z) and South (+Z) over both lanes
          armBeam.rotation.x = Math.PI / 2;
          armBeam.position.set(0, 0.1, offset / 2);
          armGroup.add(armBeam);

          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), streetPoleMat);
          strut.rotation.x = offset > 0 ? -Math.PI / 5 : Math.PI / 5;
          strut.position.set(0, -0.22, offset > 0 ? 0.35 : -0.35);
          armGroup.add(strut);

          const luminaire = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.12, 0.65),
            luminaireHousingMat
          );
          luminaire.position.set(0, 0.1, offset);
          luminaire.rotation.x = offset > 0 ? 0.06 : -0.06;
          luminaire.castShadow = true;
          armGroup.add(luminaire);

          const lensMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.2,
            metalness: 0.1,
            emissive: 0x000000,
            emissiveIntensity: 0,
          });
          streetLightLensesRef.current.push(lensMat);

          const lens = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.02, 0.52),
            lensMat
          );
          lens.position.set(0, 0.035, offset);
          armGroup.add(lens);
        } else {
          // Roads running North-South: arms reach West (-X) and East (+X) over both lanes
          armBeam.rotation.z = Math.PI / 2;
          armBeam.position.set(offset / 2, 0.1, 0);
          armGroup.add(armBeam);

          const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8), streetPoleMat);
          strut.rotation.z = offset > 0 ? Math.PI / 5 : -Math.PI / 5;
          strut.position.set(offset > 0 ? 0.35 : -0.35, -0.22, 0);
          armGroup.add(strut);

          const luminaire = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.12, 0.28),
            luminaireHousingMat
          );
          luminaire.position.set(offset, 0.1, 0);
          luminaire.rotation.z = offset > 0 ? -0.06 : 0.06;
          luminaire.castShadow = true;
          armGroup.add(luminaire);

          const lensMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.2,
            metalness: 0.1,
            emissive: 0x000000,
            emissiveIntensity: 0,
          });
          streetLightLensesRef.current.push(lensMat);

          const lens = new THREE.Mesh(
            new THREE.BoxGeometry(0.52, 0.02, 0.22),
            lensMat
          );
          lens.position.set(offset, 0.035, 0);
          armGroup.add(lens);
        }

        poleGroup.add(armGroup);

        // 5. Ground Luminous Puddle Decal on Road Pavement
        const puddleMat = new THREE.MeshBasicMaterial({
          map: roadLightPuddleTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        streetLightPuddlesRef.current.push(puddleMat);

        const puddle = new THREE.Mesh(
          new THREE.PlaneGeometry(isEW ? 5.2 : 4.4, isEW ? 4.4 : 5.2),
          puddleMat
        );
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(
          isEW ? 0 : offset,
          0.282,
          isEW ? offset : 0
        );
        poleGroup.add(puddle);
      });

      // 6. Real Three.js PointLight for key road lights
      if (hasPointLight) {
        const pLight = new THREE.PointLight(0xffeedd, 0, 26, 1.3);
        pLight.position.set(0, armElevation + 0.2, 0);
        poleGroup.add(pLight);
        streetLightSourcesRef.current.push(pLight);
      }

      streetLightsMasterGroup.add(poleGroup);
      return poleGroup;
    };

    // ----------------------------------------------------
    // RAISED MEDIAN DIVIDER ISLANDS & STREET LIGHTS ON ALL ROADS
    // ----------------------------------------------------
    const medianIslandMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.75,
      metalness: 0.1,
    });

    // 1. South Front Entrance Main Avenue (First Black Road, z = 78)
    // Continuous raised central median divider curb running down the middle
    // West median: x = -80 to x = -7.5 (leaving central entrance gate crossing x = -7.5 to +7.5 open)
    const frontMedianWest = new THREE.Mesh(new THREE.BoxGeometry(72.5, 0.52, 0.75), medianIslandMat);
    frontMedianWest.position.set(-43.75, 0.08, 78);
    frontMedianWest.receiveShadow = true;
    streetLightsMasterGroup.add(frontMedianWest);

    // East median: x = +7.5 to x = +80
    const frontMedianEast = new THREE.Mesh(new THREE.BoxGeometry(72.5, 0.52, 0.75), medianIslandMat);
    frontMedianEast.position.set(43.75, 0.08, 78);
    frontMedianEast.receiveShadow = true;
    streetLightsMasterGroup.add(frontMedianEast);

    // Median street light poles placed directly at the middle of the first black road (z = 78):
    // Left side (West):
    createMedianStreetLight(-68, 0, 78, 'east-west', true);
    createMedianStreetLight(-54, 0, 78, 'east-west', false);
    createMedianStreetLight(-40, 0, 78, 'east-west', true); // Illuminates road & West Bike Parking
    createMedianStreetLight(-26, 0, 78, 'east-west', false);
    createMedianStreetLight(-12, 0, 78, 'east-west', true);

    // Right side (East):
    createMedianStreetLight(12, 0, 78, 'east-west', true);
    createMedianStreetLight(26, 0, 78, 'east-west', false);
    createMedianStreetLight(40, 0, 78, 'east-west', true); // Illuminates road & East Bike Parking
    createMedianStreetLight(56, 0, 78, 'east-west', false);
    createMedianStreetLight(70, 0, 78, 'east-west', true);

    // 2. Loop Cross Road (Approaching road in front of academic wings, z = 50)
    // Raised central median divider
    const loopMedianWest = new THREE.Mesh(new THREE.BoxGeometry(62, 0.52, 0.65), medianIslandMat);
    loopMedianWest.position.set(-37, 0.08, 50);
    loopMedianWest.receiveShadow = true;
    streetLightsMasterGroup.add(loopMedianWest);

    const loopMedianEast = new THREE.Mesh(new THREE.BoxGeometry(62, 0.52, 0.65), medianIslandMat);
    loopMedianEast.position.set(37, 0.08, 50);
    loopMedianEast.receiveShadow = true;
    streetLightsMasterGroup.add(loopMedianEast);

    // Median street lights along middle of loop road (z = 50):
    createMedianStreetLight(-60, 0, 50, 'east-west', false);
    createMedianStreetLight(-44, 0, 50, 'east-west', true);
    createMedianStreetLight(-28, 0, 50, 'east-west', false);
    createMedianStreetLight(-12, 0, 50, 'east-west', true);
    createMedianStreetLight(12, 0, 50, 'east-west', true);
    createMedianStreetLight(28, 0, 50, 'east-west', false);
    createMedianStreetLight(44, 0, 50, 'east-west', true);
    createMedianStreetLight(60, 0, 50, 'east-west', false);

    // 3. West Boundary Avenue (x = -78)
    const westMedianIsland = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 160), medianIslandMat);
    westMedianIsland.position.set(-78, 0.08, 0);
    westMedianIsland.receiveShadow = true;
    streetLightsMasterGroup.add(westMedianIsland);

    createMedianStreetLight(-78, 0, -65, 'north-south', false);
    createMedianStreetLight(-78, 0, -38, 'north-south', true);
    createMedianStreetLight(-78, 0, -12, 'north-south', false);
    createMedianStreetLight(-78, 0, 14, 'north-south', true);
    createMedianStreetLight(-78, 0, 40, 'north-south', false);
    createMedianStreetLight(-78, 0, 65, 'north-south', true);

    // 4. East Boundary Avenue (x = +78)
    const eastMedianIsland = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 160), medianIslandMat);
    eastMedianIsland.position.set(78, 0.08, 0);
    eastMedianIsland.receiveShadow = true;
    streetLightsMasterGroup.add(eastMedianIsland);

    createMedianStreetLight(78, 0, -65, 'north-south', false);
    createMedianStreetLight(78, 0, -38, 'north-south', true);
    createMedianStreetLight(78, 0, -12, 'north-south', false);
    createMedianStreetLight(78, 0, 14, 'north-south', true);
    createMedianStreetLight(78, 0, 40, 'north-south', false);
    createMedianStreetLight(78, 0, 65, 'north-south', true);

    // 5. North Rear Road (z = -78)
    const northMedianIsland = new THREE.Mesh(new THREE.BoxGeometry(160, 0.52, 0.65), medianIslandMat);
    northMedianIsland.position.set(0, 0.08, -78);
    northMedianIsland.receiveShadow = true;
    streetLightsMasterGroup.add(northMedianIsland);

    createMedianStreetLight(-60, 0, -78, 'east-west', false);
    createMedianStreetLight(-30, 0, -78, 'east-west', true);
    createMedianStreetLight(0, 0, -78, 'east-west', true); // Rear of engineering workshop
    createMedianStreetLight(30, 0, -78, 'east-west', true);
    createMedianStreetLight(60, 0, -78, 'east-west', false);

    // ----------------------------------------------------
    // CENTRAL MONUMENTAL RED PROMENADE & CURVED STEPS
    // Accurately reconstructed with curved alignment from Frames 02, 07, 08, 11
    // ----------------------------------------------------
    const redWalkwayMat = new THREE.MeshStandardMaterial({
      color: 0xb53c30, // Distinctive terracotta-red ceremonial pavement
      roughness: 0.65,
      metalness: 0.05
    });

    const stepStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe2e5e9, // Clean light architectural step granite
      roughness: 0.7,
      metalness: 0.1
    });

    const stepRiserMat = new THREE.MeshStandardMaterial({
      color: 0xfafcff, // Crisp white marble step riser
      roughness: 0.5,
      metalness: 0.05
    });

    const balustradeMat = new THREE.MeshStandardMaterial({
      color: 0xf0f3f6, // White plaster balustrade
      roughness: 0.75
    });

    const terracottaCapMat = new THREE.MeshStandardMaterial({
      color: 0xa84232, // Terracotta coping trim
      roughness: 0.6
    });

    // 1. Lower South Promenade (from Campus Main Gate z = 78 down to Driveway Loop z = 54)
    const lowerPromenade = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.48, 24), redWalkwayMat);
    lowerPromenade.position.set(0, 0.08, 66);
    lowerPromenade.receiveShadow = true;
    const forecourt=new THREE.Group();
    forecourt.name='forecourt_entrance';
    buildingMeshesRef.current.set(forecourt.name,forecourt);
    campusGroup.add(forecourt);
    forecourt.add(lowerPromenade);

    // Marble borders on lower promenade
    const walkTrimMat = new THREE.MeshStandardMaterial({ color: 0xedebe8, roughness: 0.5 });
    const trimLowerL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 24), walkTrimMat);
    trimLowerL.position.set(-4.0, 0.09, 66);
    campusGroup.add(trimLowerL);

    const trimLowerR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 24), walkTrimMat);
    trimLowerR.position.set(4.0, 0.09, 66);
    campusGroup.add(trimLowerR);

    // 2. Mid Promenade (from Driveway Crossing z = 44 to Base of Broad Curved Steps z = 38.5)
    const midPromenade = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.48, 6.0), redWalkwayMat);
    midPromenade.position.set(0, 0.12, 41.2);
    midPromenade.receiveShadow = true;
    forecourt.add(midPromenade);

    const trimMidL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 6.0), walkTrimMat);
    trimMidL.position.set(-4.0, 0.13, 41.2);
    campusGroup.add(trimMidL);

    const trimMidR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 6.0), walkTrimMat);
    trimMidR.position.set(4.0, 0.13, 41.2);
    campusGroup.add(trimMidR);

    // ----------------------------------------------------
    // ORNAMENTAL TREE POTS MATERIAL & HELPER
    // Adds small potted topiary trees along borders and terraces
    // ----------------------------------------------------
    const potMat = new THREE.MeshStandardMaterial({
      color: 0xb85438, // Terracotta pot clay
      roughness: 0.75,
      metalness: 0.05
    });

    const potSoilMat = new THREE.MeshStandardMaterial({
      color: 0x2e2016, // Dark potting soil
      roughness: 0.95
    });

    const topiaryFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x225e2a, // Lush trimmed green topiary foliage
      roughness: 0.82,
      metalness: 0.04
    });

    const potTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728, // Woody tree trunk
      roughness: 0.9
    });

    const createTreePot = (x: number, y: number, z: number, scale = 1.0) => {
      const potGroup = new THREE.Group();
      potGroup.position.set(x, y, z);

      // Terracotta planter pot
      const potGeo = new THREE.CylinderGeometry(0.38 * scale, 0.28 * scale, 0.55 * scale, 12);
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.y = 0.275 * scale;
      pot.castShadow = true;
      potGroup.add(pot);

      // Potting soil
      const soilGeo = new THREE.CylinderGeometry(0.35 * scale, 0.35 * scale, 0.08 * scale, 12);
      const soil = new THREE.Mesh(soilGeo, potSoilMat);
      soil.position.y = 0.52 * scale;
      potGroup.add(soil);

      // Woody trunk
      const trunkGeo = new THREE.CylinderGeometry(0.06 * scale, 0.08 * scale, 0.5 * scale, 8);
      const trunk = new THREE.Mesh(trunkGeo, potTrunkMat);
      trunk.position.y = 0.75 * scale;
      trunk.castShadow = true;
      potGroup.add(trunk);

      // Sculpted spherical/conical topiary foliage
      const foliage1 = new THREE.Mesh(
        new THREE.ConeGeometry(0.55 * scale, 1.25 * scale, 8),
        topiaryFoliageMat
      );
      foliage1.position.y = 1.55 * scale;
      foliage1.castShadow = true;
      potGroup.add(foliage1);

      const foliage2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.42 * scale, 8, 8),
        topiaryFoliageMat
      );
      foliage2.position.y = 1.18 * scale;
      foliage2.castShadow = true;
      potGroup.add(foliage2);

      return potGroup;
    };

    // ----------------------------------------------------
    // GRAND MONUMENTAL CURVED ENTRANCE STEPS (ONE FULL FLOOR HEIGHT = 4.2m)
    // Minimal curve at bottom to narrow curve at top (focused & aligned with entrance)
    // Matching the monumental elevation from Frames 02, 07, 08, 11
    // ----------------------------------------------------
    const entranceStepsGroup = new THREE.Group();
    forecourt.add(entranceStepsGroup);

    const numEntranceSteps = 18; // 18 steps spanning 4.0m vertical rise (one full floor height)
    const totalRise = 4.0;
    const stepRise = totalRise / numEntranceSteps; // ~0.222m rise per step
    const arcCenterZ = 7.0;  // Center of curvature
    const rTop = 12.8;       // At top entrance landing (z = 19.8m)
    const rBottom = 29.5;    // At bottom promenade (z = 36.5m)
    const spanTop = 0.38;    // ~21.8 degrees -> narrow curve at entrance doors (~9.8m wide)
    const spanBottom = 0.52; // ~29.8 degrees -> minimal curve at bottom arrival (~15.3m wide)

    for (let s = 0; s < numEntranceSteps; s++) {
      const t = s / (numEntranceSteps - 1); // 0 at top, 1 at bottom
      const stepR = rTop + t * (rBottom - rTop);
      const stepY = 4.2 - s * stepRise;
      const stepSpan = spanTop + t * (spanBottom - spanTop);
      const stepDepth = (rBottom - rTop) / numEntranceSteps * 1.06; // ~1.0m tread
      const segments = 24;

      for (let j = 0; j < segments; j++) {
        const phi = -stepSpan / 2 + ((j + 0.5) * stepSpan) / segments;
        const segWidth = stepR * (stepSpan / segments) * 1.03;

        const posX = Math.sin(phi) * stepR;
        const posZ = arcCenterZ + Math.cos(phi) * stepR;

        // Central sector (|phi| < 0.20 - 0.05*t) is the red ceremonial carpet; flanks are granite steps
        const centerThreshold = 0.20 - t * 0.05;
        const isCenterRed = Math.abs(phi) < centerThreshold;
        const stepMat = isCenterRed ? redWalkwayMat : stepStoneMat;

        // Step block
        const stepBlock = new THREE.Mesh(
          new THREE.BoxGeometry(segWidth, stepY, stepDepth),
          stepMat
        );
        stepBlock.position.set(posX, stepY / 2, posZ);
        stepBlock.rotation.y = phi;
        stepBlock.castShadow = true;
        stepBlock.receiveShadow = true;
        entranceStepsGroup.add(stepBlock);

        // White marble riser strip on front edge
        const riser = new THREE.Mesh(
          new THREE.BoxGeometry(segWidth, stepRise * 0.96, 0.08),
          stepRiserMat
        );
        riser.position.set(
          posX + Math.sin(phi) * (stepDepth * 0.48),
          stepY - stepRise / 2,
          posZ + Math.cos(phi) * (stepDepth * 0.48)
        );
        riser.rotation.y = phi;
        entranceStepsGroup.add(riser);
      }
    }

    // Sweeping Curved Balustrades flanking the entrance steps (minimal curve to narrow curve)
    for (const side of [-1, 1]) {
      const balSegments = 20;
      for (let k = 0; k < balSegments; k++) {
        const t = k / (balSegments - 1);
        const rCur = rTop + t * (rBottom - rTop);
        const yCur = 4.2 - t * totalRise;
        const spanCur = spanTop + t * (spanBottom - spanTop);
        const phiCur = (side * spanCur) / 2;

        const bx = Math.sin(phiCur) * rCur + side * 0.45;
        const bz = arcCenterZ + Math.cos(phiCur) * rCur;

        const balustradePost = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, yCur + 0.65, 1.15),
          balustradeMat
        );
        balustradePost.position.set(bx, (yCur + 0.65) / 2, bz);
        balustradePost.rotation.y = phiCur;
        balustradePost.castShadow = true;
        balustradePost.receiveShadow = true;
        entranceStepsGroup.add(balustradePost);

        // Terracotta coping rail on top
        const coping = new THREE.Mesh(
          new THREE.BoxGeometry(0.78, 0.14, 1.18),
          terracottaCapMat
        );
        coping.position.set(bx, yCur + 0.65 + 0.07, bz);
        coping.rotation.y = phiCur;
        entranceStepsGroup.add(coping);
      }

      // ----------------------------------------------------
      // SMALL TREE POTS ALONG THE BORDERS
      // Placed on the balustrade coping and stepped plinth edges
      // ----------------------------------------------------
      const potIndices = [0.05, 0.20, 0.36, 0.52, 0.68, 0.84, 0.98];
      potIndices.forEach((t) => {
        const rCur = rTop + t * (rBottom - rTop);
        const yCur = 4.2 - t * totalRise + 0.72; // Sits right on top of coping rail
        const spanCur = spanTop + t * (spanBottom - spanTop);
        const phiCur = (side * spanCur) / 2;

        const potX = Math.sin(phiCur) * rCur + side * 0.45;
        const potZ = arcCenterZ + Math.cos(phiCur) * rCur;

        const treePot = createTreePot(potX, yCur, potZ, 0.88);
        entranceStepsGroup.add(treePot);
      });
    }

    // Additional decorative tree pots at the bottom grand entrance arrival
    const botPotL = createTreePot(-8.2, 0.2, 36.2, 1.0);
    entranceStepsGroup.add(botPotL);
    const botPotR = createTreePot(8.2, 0.2, 36.2, 1.0);
    entranceStepsGroup.add(botPotR);

    // ----------------------------------------------------
    // DRIVEWAY LOOP CURVED STEPS & TERRACED CURBS
    // Stepped tiers along the curved loop road matching Frames 07, 08, 11
    // ----------------------------------------------------
    const drivewayStepsGroup = new THREE.Group();
    forecourt.add(drivewayStepsGroup);

    // (A) Promenade Crossing Steps at Driveway Entry & Exit
    // North side of driveway crossing (descending into loop at z = 43.5)
    for (let st = 0; st < 3; st++) {
      const cStep = new THREE.Mesh(
        new THREE.BoxGeometry(8.5 + st * 0.6, 0.14, 0.9),
        redWalkwayMat
      );
      cStep.position.set(0, 0.38 - st * 0.12, 42.0 + st * 0.85);
      cStep.receiveShadow = true;
      drivewayStepsGroup.add(cStep);
    }

    // South side of driveway crossing (ascending out of loop at z = 51.5)
    for (let st = 0; st < 3; st++) {
      const cStep = new THREE.Mesh(
        new THREE.BoxGeometry(8.5 + st * 0.6, 0.14, 0.9),
        redWalkwayMat
      );
      cStep.position.set(0, 0.14 + st * 0.12, 51.5 + st * 0.85);
      cStep.receiveShadow = true;
      drivewayStepsGroup.add(cStep);
    }

    // (B) Concentric Curved Steps along Driveway Loop Borders (West & East Arcs)
    // Stepping up from the asphalt driveway onto the elevated lawn quads
    for (const side of [-1, 1]) {
      const loopArcCenter = new THREE.Vector3(side * 28, 0, 34);
      const arcRadius = 18.0;
      const numTiers = 3;
      const arcPoints = 16;

      for (let tier = 0; tier < numTiers; tier++) {
        const tierR = arcRadius - tier * 0.8;
        const tierH = 0.16;
        const tierY = 0.18 + tier * 0.14;

        for (let p = 0; p < arcPoints; p++) {
          const theta = 0.25 + (p * 1.35) / arcPoints;
          const px = loopArcCenter.x + side * Math.cos(theta) * tierR;
          const pz = loopArcCenter.z + Math.sin(theta) * tierR;

          const curvedStepSegment = new THREE.Mesh(
            new THREE.BoxGeometry(1.6, tierY, 0.85),
            stepStoneMat
          );
          curvedStepSegment.position.set(px, tierY / 2, pz);
          curvedStepSegment.rotation.y = side * (Math.PI / 2 - theta);
          curvedStepSegment.castShadow = true;
          curvedStepSegment.receiveShadow = true;
          drivewayStepsGroup.add(curvedStepSegment);
        }
      }
    }

    // Circular garden bed feature in front of entrance (visible in Frame 07 & 11)
    const flowerBedGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.6, 24);
    const bedBorderMat = new THREE.MeshStandardMaterial({ color: 0xc86448, roughness: 0.7 });
    const bedBorder = new THREE.Mesh(flowerBedGeo, bedBorderMat);
    bedBorder.position.set(0, 0.3, 44);
    bedBorder.castShadow = true;
    bedBorder.receiveShadow = true;
    campusGroup.add(bedBorder);

    const bedInnerGeo = new THREE.CylinderGeometry(2.6, 2.6, 0.65, 24);
    const bedInnerMat = new THREE.MeshStandardMaterial({ color: 0x337722, roughness: 0.8 });
    const bedInner = new THREE.Mesh(bedInnerGeo, bedInnerMat);
    bedInner.position.set(0, 0.32, 44);
    campusGroup.add(bedInner);

    // Concrete cross-paths cutting across the 4 lawn quads (visible in Frame 01 & 06)
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cc, roughness: 0.7 });
    // East lawn diagonal path
    const eastLawnPath = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.44, 45), pathMat);
    eastLawnPath.position.set(42, 0.05, 0);
    eastLawnPath.rotation.y = Math.PI / 2;
    campusGroup.add(eastLawnPath);

    // West lawn path
    const westLawnPath = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.44, 45), pathMat);
    westLawnPath.position.set(-42, 0.05, 0);
    westLawnPath.rotation.y = Math.PI / 2;
    campusGroup.add(westLawnPath);

    // ----------------------------------------------------
    // BUILDINGS ARCHITECTURE (MATERIALS)
    // ----------------------------------------------------
    const whitePlasterMat = new THREE.MeshStandardMaterial({
      color: 0xf0f3f6, // off-white clean plaster
      roughness: 0.78,
      metalness: 0.04
    });

    const tealAccentMat = new THREE.MeshStandardMaterial({
      color: 0x1f7b99, // signature teal-cyan architectural trim band
      roughness: 0.55,
      metalness: 0.15
    });

    const darkGlassMat = new THREE.MeshStandardMaterial({
      color: 0x142533, // deep reflective architectural glass
      metalness: 0.9,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88
    });

    const windowGlassMat = new THREE.MeshStandardMaterial({
      color: 0x223a4d,
      roughness: 0.2,
      metalness: 0.8
    });

    const solarPVMat = new THREE.MeshStandardMaterial({
      color: 0x0c1e36, // deep blue crystalline solar cell
      roughness: 0.18,
      metalness: 0.75
    });

    const solarFrameMat = new THREE.MeshStandardMaterial({
      color: 0xa8b0b8, // silver aluminum frame
      roughness: 0.4,
      metalness: 0.8
    });

    const solarHeatmapMat = new THREE.MeshStandardMaterial({
      color: 0xff6600, // solar irradiance heatmap
      roughness: 0.3,
      metalness: 0.2,
      emissive: 0xaa3300,
      emissiveIntensity: 0.6
    });

    // ----------------------------------------------------
    // 1. CENTRAL OCTAGONAL ROTUNDA & ATRIUM
    // ----------------------------------------------------
    solarFrameMat.name='solar_rack';
    solarPVMat.name=solarHeatmapMat.name='solar_plant';
    const rotundaGroup = new THREE.Group();
    rotundaGroup.name = 'rotunda';
    rotundaGroup.position.set(0, 0, 0);
    campusGroup.add(rotundaGroup);
    buildingMeshesRef.current.set('rotunda', rotundaGroup);

    // 8-sided octagonal geometry for 4 stories
    const octRadius = 18.0;
    const rotundaHeight = 16.5;
    const octShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + Math.PI / 8; // rotated so south facet is flat facing front!
      const x = Math.cos(angle) * octRadius;
      const y = Math.sin(angle) * octRadius;
      if (i === 0) octShape.moveTo(x, y);
      else octShape.lineTo(x, y);
    }
    octShape.closePath();

    const rotundaExtrudeGeo = new THREE.ExtrudeGeometry(octShape, {
      depth: rotundaHeight,
      bevelEnabled: false
    });
    // Rotate extrude to sit upright
    rotundaExtrudeGeo.rotateX(Math.PI / 2);

    const rotundaBody = new THREE.Mesh(rotundaExtrudeGeo, whitePlasterMat);
    rotundaBody.position.set(0, rotundaHeight, 0);
    rotundaBody.castShadow = true;
    rotundaBody.receiveShadow = true;
    rotundaGroup.add(rotundaBody);

    // Floor cornice rings (horizontal teal bands on rotunda)
    for (let f = 1; f <= 3; f++) {
      const ringHeight = f * 4.2;
      const ringGeo = new THREE.CylinderGeometry(octRadius + 0.15, octRadius + 0.15, 0.45, 8);
      ringGeo.rotateY(Math.PI / 8);
      const ringMesh = new THREE.Mesh(ringGeo, tealAccentMat);
      ringMesh.position.set(0, ringHeight, 0);
      rotundaGroup.add(ringMesh);
    }

    // Parapet roof band
    const roofRingGeo = new THREE.CylinderGeometry(octRadius + 0.25, octRadius + 0.25, 0.85, 8);
    roofRingGeo.rotateY(Math.PI / 8);
    const roofRing = new THREE.Mesh(roofRingGeo, tealAccentMat);
    roofRing.position.set(0, rotundaHeight + 0.4, 0);
    rotundaGroup.add(roofRing);

    // ----------------------------------------------------
    // MONUMENTAL RECTANGULAR/SQUARE MODULAR GLASS FACADE & CURVED RED BEAM
    // Structured in a crisp rectangular/square grid matrix with bold red border (Frames 02, 07, 08, 11)
    // ----------------------------------------------------
    const redBeamBorderMat = new THREE.MeshStandardMaterial({
      color: 0xd92323, // Bold crimson red architectural border
      roughness: 0.32,
      metalness: 0.45,
      emissive: 0x440505,
      emissiveIntensity: 0.25
    });

    const glassFrameMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb, // Crisp light aluminum mullion grid frame
      roughness: 0.35,
      metalness: 0.6
    });

    const curvedGlassGroup = new THREE.Group();
    rotundaGroup.add(curvedGlassGroup);

    // Geometry of the gentle curve in front of steps
    const glassArcCenterZ = 7.5;
    const glassRadius = 10.2;
    const glassSpan = 1.36; // ~78 degrees arc spanning the 14.8m south facet
    const glassHeight = 12.3; // Spans from y = 4.2m up to y = 16.5m (roof fascia)

    // RECTANGULAR / SQUARE MODULAR GLASS GRID
    // 8 columns across × 7 rows vertically = 56 rectangular/square glass units
    const gridCols = 8;
    const gridRows = 7;
    const paneHeight = (glassHeight - 0.5) / gridRows; // ~1.68m height per square pane

    for (let c = 0; c < gridCols; c++) {
      const gPhi = -glassSpan / 2 + ((c + 0.5) * glassSpan) / gridCols;
      const colWidth = glassRadius * (glassSpan / gridCols); // ~1.73m width per square pane
      const paneW = colWidth * 0.90; // ~1.56m glass pane width (square proportion!)

      const gX = Math.sin(gPhi) * glassRadius;
      const gZ = glassArcCenterZ + Math.cos(gPhi) * glassRadius;

      // Vertical continuous mullions between columns
      const vMullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, glassHeight, 0.30),
        glassFrameMat
      );
      vMullion.position.set(gX, 4.2 + glassHeight / 2, gZ + 0.06);
      vMullion.rotation.y = gPhi;
      curvedGlassGroup.add(vMullion);

      // Create each individual rectangular/square glass pane in this column
      for (let r = 0; r < gridRows; r++) {
        // At the bottom center (columns 3 and 4, rows 0 and 1), leave open for the Main Entrance to approach wings!
        const isCenterEntrance = (c === 3 || c === 4) && (r < 2);
        if (isCenterEntrance) continue;

        const paneY = 4.45 + r * paneHeight + paneHeight / 2;

        // Individual rectangular / square glass pane
        const squareGlassPane = new THREE.Mesh(
          new THREE.BoxGeometry(paneW, paneHeight * 0.88, 0.16),
          darkGlassMat
        );
        squareGlassPane.position.set(gX, paneY, gZ);
        squareGlassPane.rotation.y = gPhi;
        squareGlassPane.castShadow = true;
        curvedGlassGroup.add(squareGlassPane);

        // Rectangular / square pane interior frame bevel
        const paneBorder = new THREE.Mesh(
          new THREE.BoxGeometry(paneW + 0.08, paneHeight * 0.94, 0.18),
          glassFrameMat
        );
        paneBorder.position.set(gX, paneY, gZ - 0.02);
        paneBorder.rotation.y = gPhi;
        curvedGlassGroup.add(paneBorder);
      }
    }

    // ----------------------------------------------------
    // MAIN ENTRANCE PORTAL AT BOTTOM GLASS CENTER (To Approach Wings)
    // Centered at bottom of glass theme, opening directly into rotunda hub
    // ----------------------------------------------------
    const entrancePortalGroup = new THREE.Group();
    curvedGlassGroup.add(entrancePortalGroup);

    // Portal outer frame header lintel at y = 7.7m (above the 2 ground entrance rows)
    const portalHeader = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.45, 0.45),
      redBeamBorderMat
    );
    portalHeader.position.set(0, 7.65, 17.8);
    entrancePortalGroup.add(portalHeader);

    // Left and right portal jamb frame posts
    const portalJambL = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 3.4, 0.42),
      redBeamBorderMat
    );
    portalJambL.position.set(-2.55, 5.95, 17.8);
    entrancePortalGroup.add(portalJambL);

    const portalJambR = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 3.4, 0.42),
      redBeamBorderMat
    );
    portalJambR.position.set(2.55, 5.95, 17.8);
    entrancePortalGroup.add(portalJambR);

    // Grand Entrance Double Glass Doors (centered, recessed slightly)
    const glassDoorL = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 3.1, 0.12),
      darkGlassMat
    );
    glassDoorL.position.set(-1.15, 5.85, 17.6);
    entrancePortalGroup.add(glassDoorL);

    const glassDoorR = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 3.1, 0.12),
      darkGlassMat
    );
    glassDoorR.position.set(1.15, 5.85, 17.6);
    entrancePortalGroup.add(glassDoorR);

    // Door metallic handles and push-plates
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, metalness: 0.9, roughness: 0.2 });
    const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), handleMat);
    handleL.position.set(-0.25, 5.7, 17.7);
    entrancePortalGroup.add(handleL);

    const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), handleMat);
    handleR.position.set(0.25, 5.7, 17.7);
    entrancePortalGroup.add(handleR);

    // Illuminated Interior Atrium Walkway to approach the wings
    const interiorHallway = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 3.2, 4.0),
      new THREE.MeshStandardMaterial({
        color: 0xffeedd,
        roughness: 0.7,
        emissive: 0x443322,
        emissiveIntensity: 0.3
      })
    );
    interiorHallway.position.set(0, 5.85, 15.6);
    entrancePortalGroup.add(interiorHallway);

    // Horizontal continuous floor transom beams dividing the rectangular/square grid
    for (let r = 0; r <= gridRows; r++) {
      const transomY = 4.45 + r * paneHeight;
      const isRedFloorLine = (r === 0 || r === 3 || r === gridRows); // sill, mid, top floor lines

      for (let c = 0; c < gridCols; c++) {
        const gPhi = -glassSpan / 2 + ((c + 0.5) * glassSpan) / gridCols;
        const colW = glassRadius * (glassSpan / gridCols) * 1.04;
        const gX = Math.sin(gPhi) * (glassRadius + 0.08);
        const gZ = glassArcCenterZ + Math.cos(gPhi) * (glassRadius + 0.08);

        const transom = new THREE.Mesh(
          new THREE.BoxGeometry(colW, isRedFloorLine ? 0.35 : 0.12, 0.32),
          isRedFloorLine ? redBeamBorderMat : glassFrameMat
        );
        transom.position.set(gX, transomY, gZ);
        transom.rotation.y = gPhi;
        curvedGlassGroup.add(transom);
      }
    }

    // 2. CURVED GLASS BEAMS WITH BOLD RED BORDER (In front of steps)
    // (A) Top Curved Red Header Beam (y = 16.45m, directly framing below "PBR VITS" signage)
    for (let b = 0; b < gridCols; b++) {
      const bPhi = -glassSpan / 2 + ((b + 0.5) * glassSpan) / gridCols;
      const bSegW = glassRadius * (glassSpan / gridCols) * 1.05;
      const bX = Math.sin(bPhi) * (glassRadius + 0.14);
      const bZ = glassArcCenterZ + Math.cos(bPhi) * (glassRadius + 0.14);

      const topRedBeam = new THREE.Mesh(
        new THREE.BoxGeometry(bSegW, 0.70, 0.44),
        redBeamBorderMat
      );
      topRedBeam.position.set(bX, 16.5, bZ);
      topRedBeam.rotation.y = bPhi;
      topRedBeam.castShadow = true;
      curvedGlassGroup.add(topRedBeam);

      // (B) Bottom Curved Red Sill Beam (y = 4.2m, at entrance plinth line)
      const botRedBeam = new THREE.Mesh(
        new THREE.BoxGeometry(bSegW, 0.52, 0.44),
        redBeamBorderMat
      );
      botRedBeam.position.set(bX, 4.2, bZ);
      botRedBeam.rotation.y = bPhi;
      botRedBeam.castShadow = true;
      curvedGlassGroup.add(botRedBeam);
    }

    // (C) Vertical Red Border Jamb Pillars on Left and Right Ends
    for (const side of [-1, 1]) {
      const endPhi = (side * glassSpan) / 2;
      const endX = Math.sin(endPhi) * (glassRadius + 0.14);
      const endZ = glassArcCenterZ + Math.cos(endPhi) * (glassRadius + 0.14);

      const redJamb = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, glassHeight + 0.75, 0.58),
        redBeamBorderMat
      );
      redJamb.position.set(endX, 4.2 + glassHeight / 2, endZ);
      redJamb.rotation.y = endPhi;
      redJamb.castShadow = true;
      curvedGlassGroup.add(redJamb);
    }

    // ----------------------------------------------------
    // CURVED ENTRANCE PORTICO & RED BORDER BEAM (In Front of Steps)
    // ----------------------------------------------------
    // Plinth base following curve under the entrance
    const entrancePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 4.2, 3.6),
      whitePlasterMat
    );
    entrancePlinth.position.set(0, 2.1, 18.2);
    entrancePlinth.castShadow = true;
    entrancePlinth.receiveShadow = true;
    rotundaGroup.add(entrancePlinth);

    // Architectural horizontal teal band at plinth floor level (y = 4.2m)
    const plinthBand = new THREE.Mesh(
      new THREE.BoxGeometry(15.4, 0.45, 3.7),
      tealAccentMat
    );
    plinthBand.position.set(0, 4.2, 18.2);
    rotundaGroup.add(plinthBand);

    // Red carpet entrance landing porch on the 1-floor-high podium (y = 4.2m)
    const entrancePorch = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.1, 3.5), redWalkwayMat);
    entrancePorch.position.set(0, 4.25, 18.2);
    rotundaGroup.add(entrancePorch);

    // White marble border on entrance porch
    const porchBorderL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 3.5), walkTrimMat);
    porchBorderL.position.set(-4.65, 4.26, 18.2);
    rotundaGroup.add(porchBorderL);
    const porchBorderR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 3.5), walkTrimMat);
    porchBorderR.position.set(4.65, 4.26, 18.2);
    rotundaGroup.add(porchBorderR);

    // Sleek cantilevered entrance canopy at Level 2 (y = 8.4m) with curved red fascia beam
    const canopyGeo = new THREE.BoxGeometry(11.5, 0.65, 4.8);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xededed, roughness: 0.4 });
    const entranceCanopy = new THREE.Mesh(canopyGeo, canopyMat);
    entranceCanopy.position.set(0, 8.4, 18.5);
    entranceCanopy.castShadow = true;
    entranceCanopy.receiveShadow = true;
    rotundaGroup.add(entranceCanopy);

    // Curved Red Fascia Beam along the front edge of the canopy facing the steps (no blocking columns)
    const canopyRedBeam = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.45, 0.35),
      redBeamBorderMat
    );
    canopyRedBeam.position.set(0, 8.4, 20.95);
    canopyRedBeam.castShadow = true;
    rotundaGroup.add(canopyRedBeam);

    // Decorative tree pots on the corners of the elevated entrance terrace (y = 4.2m)
    const terracePotL = createTreePot(-6.2, 4.2, 19.2, 0.95);
    rotundaGroup.add(terracePotL);
    const terracePotR = createTreePot(6.2, 4.2, 19.2, 0.95);
    rotundaGroup.add(terracePotR);

    // ----------------------------------------------------
    // 3D RED LETTERING SIGNAGE: "PBR VITS"
    // Visible in Frame 07, 08, 11 on the fascia above the glass facade!
    // ----------------------------------------------------
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 1024;
    signCanvas.height = 256;
    const ctx = signCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 256);
    // Draw bold 3D red letters "PBR VITS"
    ctx.font = '900 130px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dc2626'; // bold bright red
    ctx.fillText('PBR VITS', 512, 128);

    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.needsUpdate = true;

    const signMat = new THREE.MeshStandardMaterial({
      map: signTexture,
      transparent: true,
      roughness: 0.3,
      metalness: 0.4,
      emissive: 0xaa1111,
      emissiveIntensity: 0.35
    });

    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 3.1), signMat);
    signMesh.position.set(0, 17.5, 17.85);
    rotundaGroup.add(signMesh);
    signMeshRef.current = signMesh;

    // ----------------------------------------------------
    // FACETED OCTAGONAL UMBRELLA CANOPY DOME ROOF
    // Alternating blue and off-white/aluminum radial segments!
    // ----------------------------------------------------
    const domeGroup = new THREE.Group();
    domeGroup.position.set(0, rotundaHeight, 0);

    const domeRadius = 18.6;
    const domeApexHeight = 5.2;

    const blueRoofMat = new THREE.MeshStandardMaterial({
      color: 0x2e86be, // sky-blue roof segment
      roughness: 0.45,
      metalness: 0.25
    });
    const whiteRoofMat = new THREE.MeshStandardMaterial({
      color: 0xd8e4ec, // off-white / light-silver segment
      roughness: 0.5,
      metalness: 0.3
    });

    // 8 radial triangular wedge segments meeting at apex (0, domeApexHeight, 0)
    for (let i = 0; i < 8; i++) {
      const angle1 = (i * Math.PI) / 4 + Math.PI / 8;
      const angle2 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;

      const p1 = new THREE.Vector3(Math.cos(angle1) * domeRadius, 0, Math.sin(angle1) * domeRadius);
      const p2 = new THREE.Vector3(Math.cos(angle2) * domeRadius, 0, Math.sin(angle2) * domeRadius);
      const apex = new THREE.Vector3(0, domeApexHeight, 0);

      const triGeo = new THREE.BufferGeometry();
      const vertices = new Float32Array([
        apex.x, apex.y, apex.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z
      ]);
      triGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      triGeo.computeVertexNormals();

      const mat = (i % 2 === 0) ? blueRoofMat : whiteRoofMat;
      const segmentMesh = new THREE.Mesh(triGeo, mat);
      segmentMesh.castShadow = true;
      segmentMesh.receiveShadow = true;
      domeGroup.add(segmentMesh);

      // Dark radial rib seam dividing the segments
      const ribCurve = new THREE.LineCurve3(apex, p1);
      const ribGeo = new THREE.TubeGeometry(ribCurve, 1, 0.16, 6, false);
      const ribMesh = new THREE.Mesh(ribGeo, new THREE.MeshStandardMaterial({ color: 0x1a3344, roughness: 0.5 }));
      domeGroup.add(ribMesh);
    }

    // Central skylight cupola lantern on dome apex
    const cupolaBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.8, 1.2, 8),
      whitePlasterMat
    );
    cupolaBase.position.set(0, domeApexHeight + 0.6, 0);
    domeGroup.add(cupolaBase);

    const cupolaCap = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 1.4, 8),
      blueRoofMat
    );
    cupolaCap.position.set(0, domeApexHeight + 1.8, 0);
    domeGroup.add(cupolaCap);

    rotundaGroup.add(domeGroup);

    // ----------------------------------------------------
    // 2. FOUR DIAGONAL RADIAL WINGS (SW, SE, NW, NE)
    // 2 Floors with Ground Floor (3 levels total = 12.6m height)
    // Features exterior column-wise borders on each floor
    // ----------------------------------------------------
    const wingFloors = 3;    // Ground Floor + 2 Upper Floors = 3 floors total
    const floorH = 4.2;      // Standard institutional floor height
    const wingHeight = wingFloors * floorH; // 12.6m total height
    const wingWidth = 13.8;  // Exactly matches the rotunda diagonal facet width: 2 * R * sin(pi/8)
    const rStart = 15.6;     // Penetrates slightly into the rotunda facet (r_facet = 16.63)
    const rEnd = 65.0;       // Outer perimeter tip
    const rSplitStart = 21.0; // Where central light-well begins after solid vestibule
    const rSplitEnd = 61.5;   // Where central light-well ends before solid end-cap
    const splitLength = rSplitEnd - rSplitStart; // 40.5m
    const halfWidth = (wingWidth - 2.6) / 2;     // 5.6m each side, with 2.6m light-well in center

    // Material for column-wise exterior architectural borders (Signature Architectural Blue)
    const columnBorderMat = new THREE.MeshStandardMaterial({
      color: 0x1d70b8, // Signature royal/sky architectural blue color
      roughness: 0.38,
      metalness: 0.22
    });

    // 4 Symmetrical diagonal axes: SW (225°), SE (315°), NW (135°), NE (45°)
    const wingsData = [
      { id: 'wing_sw', name: 'South-West Radial Wing', angle: (5 * Math.PI) / 4 },
      { id: 'wing_se', name: 'South-East Radial Wing', angle: (7 * Math.PI) / 4 },
      { id: 'wing_nw', name: 'North-West Radial Wing', angle: (3 * Math.PI) / 4 },
      { id: 'wing_ne', name: 'North-East Radial Wing', angle: Math.PI / 4 },
    ];

    wingsData.forEach((w) => {
      const wingGroup = new THREE.Group();
      wingGroup.name = w.id;
      buildingMeshesRef.current.set(w.id, wingGroup);

      const isSEWing = w.id === 'wing_se';
      const upperGroup = new THREE.Group();
      upperGroup.name = `${w.id}_upper_floors`;
      if (isSEWing) {
        wingSEUpperGroupRef.current = upperGroup;
        wingGroup.add(upperGroup);
      }

      const gfShellGroup = new THREE.Group();
      gfShellGroup.name = `${w.id}_gf_exterior_shell`;
      if (isSEWing) {
        wingSEGfShellGroupRef.current = gfShellGroup;
        wingGroup.add(gfShellGroup);
      }

      const addToTarget = (mesh: THREE.Object3D, isUpper: boolean = false, isGfExterior: boolean = false) => {
        if (!isSEWing) {
          wingGroup.add(mesh);
        } else if (isUpper) {
          upperGroup.add(mesh);
        } else if (isGfExterior) {
          gfShellGroup.add(mesh);
        } else {
          wingGroup.add(mesh);
        }
      };

      // (A) Connecting Vestibule (Integrated flush into the Central Rotunda Facet)
      // Spans from rStart (15.6m) to rSplitStart (21.0m)
      const vestibuleLength = rSplitStart - rStart;
      if (!isSEWing) {
        const vestibuleBlock = new THREE.Mesh(
          new THREE.BoxGeometry(vestibuleLength, wingHeight, wingWidth),
          whitePlasterMat
        );
        vestibuleBlock.position.set(rStart + vestibuleLength / 2, wingHeight / 2, 0);
        vestibuleBlock.castShadow = true;
        vestibuleBlock.receiveShadow = true;
        wingGroup.add(vestibuleBlock);
      } else {
        // Ground floor vestibule exterior block
        const gfVestibule = new THREE.Mesh(
          new THREE.BoxGeometry(vestibuleLength, floorH, wingWidth),
          whitePlasterMat
        );
        gfVestibule.position.set(rStart + vestibuleLength / 2, floorH / 2, 0);
        gfVestibule.castShadow = true;
        gfVestibule.receiveShadow = true;
        gfShellGroup.add(gfVestibule);

        // Upper floor vestibule block (Floors 1 & 2)
        const upperH = wingHeight - floorH;
        const upperVestibule = new THREE.Mesh(
          new THREE.BoxGeometry(vestibuleLength, upperH, wingWidth),
          whitePlasterMat
        );
        upperVestibule.position.set(rStart + vestibuleLength / 2, floorH + upperH / 2, 0);
        upperVestibule.castShadow = true;
        upperVestibule.receiveShadow = true;
        upperGroup.add(upperVestibule);
      }

      // (B) Main Wing Structure with Central Longitudinal Light-Well Slot
      if (!isSEWing) {
        // Left classroom block (outer flank)
        const leftBlock = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, wingHeight, halfWidth),
          whitePlasterMat
        );
        leftBlock.position.set(rSplitStart + splitLength / 2, wingHeight / 2, halfWidth / 2 + 1.3);
        leftBlock.castShadow = true;
        leftBlock.receiveShadow = true;
        wingGroup.add(leftBlock);

        // Right classroom block (inner flank)
        const rightBlock = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, wingHeight, halfWidth),
          whitePlasterMat
        );
        rightBlock.position.set(rSplitStart + splitLength / 2, wingHeight / 2, -(halfWidth / 2 + 1.3));
        rightBlock.castShadow = true;
        rightBlock.receiveShadow = true;
        wingGroup.add(rightBlock);
      } else {
        const upperH = wingHeight - floorH;
        // Upper Left block (Floors 1 & 2)
        const upperLeft = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, upperH, halfWidth),
          whitePlasterMat
        );
        upperLeft.position.set(rSplitStart + splitLength / 2, floorH + upperH / 2, halfWidth / 2 + 1.3);
        upperLeft.castShadow = true;
        upperLeft.receiveShadow = true;
        upperGroup.add(upperLeft);

        // Upper Right block (Floors 1 & 2)
        const upperRight = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, upperH, halfWidth),
          whitePlasterMat
        );
        upperRight.position.set(rSplitStart + splitLength / 2, floorH + upperH / 2, -(halfWidth / 2 + 1.3));
        upperRight.castShadow = true;
        upperRight.receiveShadow = true;
        upperGroup.add(upperRight);

        // Ground Floor Exterior Outer Walls for South-East Wing
        const gfOuterWall = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, floorH, 0.25),
          whitePlasterMat
        );
        gfOuterWall.position.set(rSplitStart + splitLength / 2, floorH / 2, wingWidth / 2);
        gfOuterWall.castShadow = true;
        gfOuterWall.receiveShadow = true;
        gfShellGroup.add(gfOuterWall);

        const gfInnerWall = new THREE.Mesh(
          new THREE.BoxGeometry(splitLength, floorH, 0.25),
          whitePlasterMat
        );
        gfInnerWall.position.set(rSplitStart + splitLength / 2, floorH / 2, -wingWidth / 2);
        gfInnerWall.castShadow = true;
        gfInnerWall.receiveShadow = true;
        gfShellGroup.add(gfInnerWall);

        // Build detailed Ground Floor Interior digital twin
        // Loaded when the visitor enters this wing.
      }

      // Light-well cross bridges linking left & right blocks at Floor 2 (8.4m)
      for (const bridgeR of [31, 41, 51]) {
        const bridge = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.45, 2.6),
          whitePlasterMat
        );
        bridge.position.set(bridgeR, 8.4, 0);
        addToTarget(bridge, true);
      }

      // (C) Outer Tip End-Cap Block
      const endCapLength = rEnd - rSplitEnd; // 3.5m
      if (!isSEWing) {
        const endCap = new THREE.Mesh(
          new THREE.BoxGeometry(endCapLength, wingHeight, wingWidth),
          whitePlasterMat
        );
        endCap.position.set(rSplitEnd + endCapLength / 2, wingHeight / 2, 0);
        endCap.castShadow = true;
        endCap.receiveShadow = true;
        wingGroup.add(endCap);
      } else {
        const upperH = wingHeight - floorH;
        const gfEndCap = new THREE.Mesh(
          new THREE.BoxGeometry(endCapLength, floorH, wingWidth),
          whitePlasterMat
        );
        gfEndCap.position.set(rSplitEnd + endCapLength / 2, floorH / 2, 0);
        gfEndCap.castShadow = true;
        gfEndCap.receiveShadow = true;
        gfShellGroup.add(gfEndCap);

        const upperEndCap = new THREE.Mesh(
          new THREE.BoxGeometry(endCapLength, upperH, wingWidth),
          whitePlasterMat
        );
        upperEndCap.position.set(rSplitEnd + endCapLength / 2, floorH + upperH / 2, 0);
        upperEndCap.castShadow = true;
        upperEndCap.receiveShadow = true;
        upperGroup.add(upperEndCap);
      }

      // (D) Continuous Horizontal Teal-Cyan Accent Bands on each floor
      const totalWingLength = rEnd - rStart;
      for (let floor = 1; floor <= wingFloors; floor++) {
        const bandH = floor === wingFloors ? 0.75 : 0.45;
        const bandY = floor === wingFloors ? wingHeight + 0.35 : floor * floorH;
        const trimMesh = new THREE.Mesh(
          new THREE.BoxGeometry(totalWingLength + 0.1, bandH, wingWidth + 0.15),
          tealAccentMat
        );
        trimMesh.position.set(rStart + totalWingLength / 2, bandY, 0);
        addToTarget(trimMesh, floor > 1, floor === 1);
      }

      // (E) Parapet Roof Edge Curb
      const parapetRim = new THREE.Mesh(
        new THREE.BoxGeometry(totalWingLength, 0.7, wingWidth),
        whitePlasterMat
      );
      parapetRim.position.set(rStart + totalWingLength / 2, wingHeight + 0.35, 0);
      addToTarget(parapetRim, true);

      // (F) Repeated Windows Matrix along Outer and Inner Facades (Ground + 2 Floors)
      const numWindows = 11;
      const winW = 1.9;
      const winH = 1.4;

      for (let i = 0; i < numWindows; i++) {
        const xPos = rSplitStart + 2.5 + i * 3.4;
        for (let floor = 1; floor <= wingFloors; floor++) {
          const yPos = (floor - 1) * floorH + 2.2;

          // Outer side window
          const win1 = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), windowGlassMat);
          win1.position.set(xPos, yPos, wingWidth / 2 + 0.14);
          addToTarget(win1, floor > 1, floor === 1);
          windowMeshesRef.current.push(win1);

          // Inner side window
          const win2 = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), windowGlassMat);
          win2.position.set(xPos, yPos, -(wingWidth / 2 + 0.14));
          win2.rotation.y = Math.PI;
          addToTarget(win2, floor > 1, floor === 1);
          windowMeshesRef.current.push(win2);
        }
      }

      // (G) COLUMN-WISE EXTERIOR BORDERS ON EACH FLOOR
      const colBorderW = 0.36; // Width of column border
      const colBorderH = 3.65; // Height of column border per floor
      const colBorderD = 0.26; // Protrusion from exterior wall
      const numCols = numWindows + 1; // 12 column pilasters per floor

      for (let i = 0; i < numCols; i++) {
        const colX = rSplitStart + 0.8 + i * 3.4;

        for (let floor = 1; floor <= wingFloors; floor++) {
          const colY = (floor - 1) * floorH + floorH / 2;

          // Outer facade column-wise border
          const outerColBorder = new THREE.Mesh(
            new THREE.BoxGeometry(colBorderW, colBorderH, colBorderD),
            columnBorderMat
          );
          outerColBorder.position.set(colX, colY, wingWidth / 2 + colBorderD / 2);
          outerColBorder.castShadow = true;
          outerColBorder.receiveShadow = true;
          addToTarget(outerColBorder, floor > 1, floor === 1);

          // Inner facade column-wise border
          const innerColBorder = new THREE.Mesh(
            new THREE.BoxGeometry(colBorderW, colBorderH, colBorderD),
            columnBorderMat
          );
          innerColBorder.position.set(colX, colY, -(wingWidth / 2 + colBorderD / 2));
          innerColBorder.castShadow = true;
          innerColBorder.receiveShadow = true;
          addToTarget(innerColBorder, floor > 1, floor === 1);
        }
      }

      // Blue column borders on outer tip end-cap facade
      for (const zOffset of [-wingWidth / 3.2, 0, wingWidth / 3.2]) {
        for (let floor = 1; floor <= wingFloors; floor++) {
          const colY = (floor - 1) * floorH + floorH / 2;
          const endColBorder = new THREE.Mesh(
            new THREE.BoxGeometry(colBorderD, colBorderH, colBorderW),
            columnBorderMat
          );
          endColBorder.position.set(rEnd + colBorderD / 2, colY, zOffset);
          endColBorder.castShadow = true;
          endColBorder.receiveShadow = true;
          addToTarget(endColBorder, floor > 1, floor === 1);
        }
      }

      // (H) COLUMN-WISE BLUE SOLID CURVED STRUCTURE BORDER AT TOP OF WINGS
      const bayW = 3.4; // Bay width between column borders
      const bayCurveHeight = 0.85; // Graceful solid curve rise

      const bayPedimentShape = new THREE.Shape();
      bayPedimentShape.moveTo(-bayW / 2, 0);
      bayPedimentShape.quadraticCurveTo(0, bayCurveHeight, bayW / 2, 0);
      bayPedimentShape.lineTo(bayW / 2, -0.05);
      bayPedimentShape.lineTo(-bayW / 2, -0.05);
      bayPedimentShape.closePath();

      const bayPedimentGeo = new THREE.ExtrudeGeometry(bayPedimentShape, {
        depth: colBorderD,
        bevelEnabled: false
      });
      bayPedimentGeo.translate(0, 0, -colBorderD / 2);

      for (const zSide of [1, -1]) {
        const zPos = zSide * (wingWidth / 2 + colBorderD / 2);

        for (let i = 0; i < numWindows; i++) {
          const x1 = rSplitStart + 0.8 + i * 3.4;
          const x2 = rSplitStart + 0.8 + (i + 1) * 3.4;
          const xMid = (x1 + x2) / 2;

          const bayPediment = new THREE.Mesh(bayPedimentGeo, columnBorderMat);
          bayPediment.position.set(xMid, wingHeight + 0.35, zPos);
          bayPediment.castShadow = true;
          bayPediment.receiveShadow = true;
          addToTarget(bayPediment, true);
        }
      }

      // Solid filled curved pediment crowning the outer tip end-cap facade
      const tipCurveShape = new THREE.Shape();
      const halfTipW = wingWidth / 2;
      tipCurveShape.moveTo(-halfTipW, 0);
      tipCurveShape.quadraticCurveTo(0, 1.25, halfTipW, 0);
      tipCurveShape.lineTo(halfTipW, -0.05);
      tipCurveShape.lineTo(-halfTipW, -0.05);
      tipCurveShape.closePath();

      const tipPedimentGeo = new THREE.ExtrudeGeometry(tipCurveShape, {
        depth: colBorderD,
        bevelEnabled: false
      });
      tipPedimentGeo.translate(0, 0, -colBorderD / 2);

      const tipPediment = new THREE.Mesh(tipPedimentGeo, columnBorderMat);
      tipPediment.position.set(rEnd + colBorderD / 2, wingHeight + 0.35, 0);
      tipPediment.rotation.y = Math.PI / 2;
      tipPediment.castShadow = true;
      tipPediment.receiveShadow = true;
      addToTarget(tipPediment, true);

      // (G) Systematic Solar PV Arrays on Wing Roof
      const panelRows = 10;
      const panelW = 3.2;
      const panelD = 2.0;

      for (let r = 0; r < panelRows; r++) {
        const panelX = rSplitStart + 3.0 + r * 3.6;
        for (let c = 0; c < 2; c++) {
          const panelZ = (c === 0 ? 1 : -1) * 4.1;

          const rack = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.22, panelD), solarFrameMat);
          rack.position.set(panelX, wingHeight + 1.02, panelZ);
          rack.rotation.x = 0.12;
          addToTarget(rack, true);

          const pvMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(panelW - 0.2, panelD - 0.2),
            showSolarHeatmap ? solarHeatmapMat : solarPVMat
          );
          pvMesh.rotation.x = -Math.PI / 2 + 0.12;
          pvMesh.position.set(panelX, wingHeight + 1.15, panelZ);
          pvMesh.castShadow = true;
          addToTarget(pvMesh, true);

        }
      }

      // INTEGRATE DIRECTLY WITH CAMPUS CENTER (0, 0, 0)
      wingGroup.position.set(0, 0, 0);
      wingGroup.rotation.y = w.angle;

      campusGroup.add(wingGroup);
    });

    // ----------------------------------------------------
    // 3. NORTH MECHANICAL WORKSHOP & STEEL TRUSS PAVILION
    // Seamlessly integrated with the North Facet of the Central Rotunda
    // ----------------------------------------------------
    const workshopGroup = new THREE.Group();
    workshopGroup.name = 'workshop_north';
    buildingMeshesRef.current.set('workshop_north', workshopGroup);

    // Enclosed connecting vestibule joining the rotunda north wall (z = -16.0) to workshop shed (z = -24.0)
    const northConnector = new THREE.Mesh(
      new THREE.BoxGeometry(18, 12, 8.5),
      whitePlasterMat
    );
    northConnector.position.set(0, 6.0, -20.25);
    northConnector.castShadow = true;
    northConnector.receiveShadow = true;
    workshopGroup.add(northConnector);

    // Workshop ground concrete slab (z = -24.0 to -52.0, center at z = -38.0)
    workshopGroup.position.set(0, 0, -38);

    const shedSlab = new THREE.Mesh(
      new THREE.BoxGeometry(38, 0.6, 28),
      new THREE.MeshStandardMaterial({ color: 0xd8d3cc, roughness: 0.85 })
    );
    shedSlab.position.set(0, 0.3, 0);
    shedSlab.receiveShadow = true;
    workshopGroup.add(shedSlab);

    // Brick side perimeter knee-walls
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xa8523c, roughness: 0.85 });
    const wallEast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 28), brickMat);
    wallEast.position.set(18.5, 2.0, 0);
    wallEast.castShadow = true;
    workshopGroup.add(wallEast);

    const wallWest = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 28), brickMat);
    wallWest.position.set(-18.5, 2.0, 0);
    wallWest.castShadow = true;
    workshopGroup.add(wallWest);

    // Parallel Exposed Steel Roof Trusses (Terracotta Red Girders)
    const steelTrussMat = new THREE.MeshStandardMaterial({
      color: 0x9e3828, // structural red primer
      roughness: 0.45,
      metalness: 0.7
    });

    const numTrusses = 9;
    for (let t = 0; t < numTrusses; t++) {
      const tZ = -12.0 + t * 3.0;

      // Bottom chord
      const bChord = new THREE.Mesh(new THREE.BoxGeometry(37.5, 0.3, 0.3), steelTrussMat);
      bChord.position.set(0, 6.5, tZ);
      workshopGroup.add(bChord);

      // Angled rafters meeting at peak
      const rafterLeft = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.3, 0.3), steelTrussMat);
      rafterLeft.position.set(-9.4, 8.2, tZ);
      rafterLeft.rotation.z = 0.18;
      workshopGroup.add(rafterLeft);

      const rafterRight = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.3, 0.3), steelTrussMat);
      rafterRight.position.set(9.4, 8.2, tZ);
      rafterRight.rotation.z = -0.18;
      workshopGroup.add(rafterRight);

      // Vertical struts
      for (let s = -3; s <= 3; s++) {
        const strutH = 3.2 - Math.abs(s) * 0.7;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.2, strutH, 0.2), steelTrussMat);
        strut.position.set(s * 5.0, 6.5 + strutH / 2, tZ);
        workshopGroup.add(strut);
      }
    }

    // Translucent corrugated roof sheeting spanning over trusses
    const corrugatedMat = new THREE.MeshStandardMaterial({
      color: 0x9ea9b3,
      roughness: 0.5,
      metalness: 0.3,
      transparent: true,
      opacity: 0.72
    });
    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.15, 29), corrugatedMat);
    roofLeft.position.set(-9.6, 9.8, 0);
    roofLeft.rotation.z = 0.18;
    roofLeft.castShadow = true;
    roofLeft.receiveShadow = true;
    workshopGroup.add(roofLeft);

    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.15, 29), corrugatedMat);
    roofRight.position.set(9.6, 9.8, 0);
    roofRight.rotation.z = -0.18;
    roofRight.castShadow = true;
    roofRight.receiveShadow = true;
    workshopGroup.add(roofRight);

    campusGroup.add(workshopGroup);

    // ----------------------------------------------------
    // 4. EASTERN PERIMETER LINEAR ANNEX BLOCK (ANNEX-E)
    // Clearly seen running along the east boundary in Frames 01, 03, 06, 10!
    // ----------------------------------------------------
    const annexGroup = new THREE.Group();
    annexGroup.name = 'annex_east';
    buildingMeshesRef.current.set('annex_east', annexGroup);
    annexGroup.position.set(64, 0, -5);

    const annexLength = 74.0;
    const annexWidth = 11.5;
    const annexHeight = 15.2;

    const annexBody = new THREE.Mesh(
      new THREE.BoxGeometry(annexWidth, annexHeight, annexLength),
      whitePlasterMat
    );
    annexBody.position.set(0, annexHeight / 2, 0);
    annexBody.castShadow = true;
    annexBody.receiveShadow = true;
    annexGroup.add(annexBody);

    // Architectural horizontal banding
    for (let f = 1; f <= 4; f++) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(annexWidth + 0.2, 0.4, annexLength + 0.2),
        tealAccentMat
      );
      band.position.set(0, f * 3.7, 0);
      annexGroup.add(band);
    }

    // Windows along west facade facing campus quad
    const numAnnexWindows = 18;
    for (let i = 0; i < numAnnexWindows; i++) {
      const zPos = -annexLength / 2 + 4.0 + i * 3.8;
      for (let floor = 1; floor <= 4; floor++) {
        const yPos = (floor - 1) * 3.7 + 2.0;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), windowGlassMat);
        win.position.set(-annexWidth / 2 - 0.05, yPos, zPos);
        win.rotation.y = -Math.PI / 2;
        annexGroup.add(win);
        windowMeshesRef.current.push(win);
      }
    }

    // Rooftop overhead water tanks and machine room
    const tankRoom = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 3.2, 8.0),
      whitePlasterMat
    );
    tankRoom.position.set(0, annexHeight + 1.6, -18);
    tankRoom.castShadow = true;
    annexGroup.add(tankRoom);

    campusGroup.add(annexGroup);

    // ----------------------------------------------------
    // 5. CAMPUS VEGETATION (ASHOKA & CONICAL CYPRESS TREES)
    // Accurately arranged along avenues and perimeter as in drone frames!
    // ----------------------------------------------------
    const treeGroup = new THREE.Group();
    campusGroup.add(treeGroup);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x245e2a, // dark cypress green
      roughness: 0.85,
      metalness: 0.05
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3728, // tree bark brown
      roughness: 0.9
    });

    const createAshokaTree = (x: number, z: number, scale = 1.0) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);

      // Trunk
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * scale, 0.35 * scale, 2.5 * scale, 6), trunkMat);
      trunk.position.y = 1.25 * scale;
      trunk.castShadow = true;
      tree.add(trunk);

      // Conical Ashoka foliage layers
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * scale, 4.5 * scale, 7), foliageMat);
      cone1.position.y = 4.2 * scale;
      cone1.castShadow = true;
      tree.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.1 * scale, 3.5 * scale, 7), foliageMat);
      cone2.position.y = 6.2 * scale;
      cone2.castShadow = true;
      tree.add(cone2);

      treeGroup.add(tree);
    };

    // Trees lining the front horizontal road (framing behind bike parking bays)
    for (let x = -70; x <= 70; x += 7.5) {
      if (Math.abs(x) > 6.0) {
        if (Math.abs(x) < 14 || Math.abs(x) > 63) {
          createAshokaTree(x, 72, 1.1);
        } else {
          // Beautiful row behind the covered bike parking canopies
          createAshokaTree(x, 65.2, 1.05);
        }
      }
    }

    // Trees along east and west avenue borders
    for (let z = -65; z <= 65; z += 8.5) {
      createAshokaTree(72, z, 1.05);
      createAshokaTree(-72, z, 1.05);
    }

    // Trees around the front loop lawn perimeter
    createAshokaTree(-22, 54, 0.95);
    createAshokaTree(-32, 53, 0.95);
    createAshokaTree(-42, 51, 0.95);
    createAshokaTree(22, 54, 0.95);
    createAshokaTree(32, 53, 0.95);
    createAshokaTree(42, 51, 0.95);

    // Round canopy shade trees on the lawn quads
    const roundTreeMat = new THREE.MeshStandardMaterial({ color: 0x3d7832, roughness: 0.8 });
    const createRoundTree = (x: number, z: number) => {
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3.0, 6), trunkMat);
      tr.position.y = 1.5;
      t.add(tr);
      const f = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 8), roundTreeMat);
      f.position.y = 4.5;
      f.castShadow = true;
      t.add(f);
      treeGroup.add(t);
    };

    createRoundTree(-48, 12);
    createRoundTree(-52, -18);
    createRoundTree(46, -38);
    createRoundTree(-16, -65);
    createRoundTree(16, -65);

    // ----------------------------------------------------
    // 6. PERIMETER BOUNDARY WALL & MAIN ENTRANCE GATE
    // ----------------------------------------------------
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdcdfd3, roughness: 0.8 });
    const wallH = 1.8;

    // South front boundary wall with entrance gate gap
    const wallSouthLeft = new THREE.Mesh(new THREE.BoxGeometry(78, wallH, 0.8), wallMat);
    wallSouthLeft.position.set(-47, wallH / 2, 85);
    campusGroup.add(wallSouthLeft);

    const wallSouthRight = new THREE.Mesh(new THREE.BoxGeometry(78, wallH, 0.8), wallMat);
    wallSouthRight.position.set(47, wallH / 2, 85);
    campusGroup.add(wallSouthRight);

    // Main entrance gate pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb53c30, roughness: 0.6 });
    const pillarLeft = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 1.8), pillarMat);
    pillarLeft.position.set(-7.5, 1.8, 85);
    campusGroup.add(pillarLeft);

    const pillarRight = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 1.8), pillarMat);
    pillarRight.position.set(7.5, 1.8, 85);
    campusGroup.add(pillarRight);

    // East boundary wall
    const wallEastPerimeter = new THREE.Mesh(new THREE.BoxGeometry(0.8, wallH, 172), wallMat);
    wallEastPerimeter.position.set(86, wallH / 2, 0);
    campusGroup.add(wallEastPerimeter);

    // West boundary wall
    const wallWestPerimeter = new THREE.Mesh(new THREE.BoxGeometry(0.8, wallH, 172), wallMat);
    wallWestPerimeter.position.set(-86, wallH / 2, 0);
    campusGroup.add(wallWestPerimeter);

    // North boundary wall
    const wallNorthPerimeter = new THREE.Mesh(new THREE.BoxGeometry(172, wallH, 0.8), wallMat);
    wallNorthPerimeter.position.set(0, wallH / 2, -86);
    campusGroup.add(wallNorthPerimeter);

    // ----------------------------------------------------
    // 7. INTER-WING PEDESTRIAN PATHWAYS & STUDENT TRAFFIC FLOW
    // Connecting all 4 radial wings, central rotunda concourse & quads
    // ----------------------------------------------------
    const pedestrianMasterGroup = new THREE.Group();
    pedestrianMasterGroup.name = 'pedestrian_network';
    campusGroup.add(pedestrianMasterGroup);
    const animatedFlow = new THREE.Group();
    pedestrianMasterGroup.add(animatedFlow);
    pedestrianGroupRef.current = animatedFlow;
    animatedFlow.visible = showPedestrianFlow;

    const pathPavingMat = new THREE.MeshStandardMaterial({
      color: 0xd4ceb8, // Light granite paving stone
      roughness: 0.82,
      metalness: 0.05
    });

    const pathBorderMat = new THREE.MeshStandardMaterial({
      color: 0x9e3f32, // Terracotta/granite curb edge
      roughness: 0.7,
      metalness: 0.08
    });

    const bollardMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.4,
      metalness: 0.8
    });

    const bollardLightMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xffb703,
      emissiveIntensity: 0.8,
      roughness: 0.2
    });

    const benchWoodMat = new THREE.MeshStandardMaterial({
      color: 0x854d0e,
      roughness: 0.7
    });

    const benchMetalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.8,
      roughness: 0.3
    });

    // Helper to generate smooth paved ribbons with left/right stone curbs along any curve
    const createCurvedPathwayRibbon = (
      curve: THREE.CatmullRomCurve3,
      width: number,
      pavingMaterial: THREE.Material,
      borderMaterial?: THREE.Material,
      segments = 40
    ) => {
      const ribbonGroup = new THREE.Group();
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const up = new THREE.Vector3(0, 1, 0);

      const points: THREE.Vector3[] = [];
      const normals: THREE.Vector3[] = [];

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const pt = curve.getPointAt(t);
        const rawTan = curve.getTangentAt(t);
        const tan = (rawTan && rawTan.lengthSq() > 0.0001) ? rawTan.clone().normalize() : new THREE.Vector3(1, 0, 0);
        const norm = new THREE.Vector3().crossVectors(tan, up).normalize();
        points.push(pt);
        normals.push(norm);

        const left = pt.clone().addScaledVector(norm, -width / 2);
        const right = pt.clone().addScaledVector(norm, width / 2);

        positions.push(left.x, 0.285, left.z);
        positions.push(right.x, 0.285, right.z);

        uvs.push(0, t * 8);
        uvs.push(1, t * 8);

        if (i < segments) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2);
          indices.push(base + 1, base + 3, base + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, pavingMaterial);
      mesh.receiveShadow = true;
      ribbonGroup.add(mesh);

      // Curbs on left and right borders
      if (borderMaterial) {
        const curbWidth = 0.22;
        const addCurb = (offsetSign: number) => {
          const curbPos: number[] = [];
          const curbIdx: number[] = [];
          for (let i = 0; i <= segments; i++) {
            const pt = points[i];
            const norm = normals[i];
            const inner = pt.clone().addScaledVector(norm, offsetSign * (width / 2));
            const outer = pt.clone().addScaledVector(norm, offsetSign * (width / 2 + curbWidth));

            curbPos.push(inner.x, 0.305, inner.z);
            curbPos.push(outer.x, 0.305, outer.z);

            if (i < segments) {
              const base = i * 2;
              curbIdx.push(base, base + 1, base + 2);
              curbIdx.push(base + 1, base + 3, base + 2);
            }
          }
          const curbGeo = new THREE.BufferGeometry();
          curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
          curbGeo.setIndex(curbIdx);
          curbGeo.computeVertexNormals();
          const curbMesh = new THREE.Mesh(curbGeo, borderMaterial);
          curbMesh.receiveShadow = true;
          ribbonGroup.add(curbMesh);
        };

        addCurb(-1);
        addCurb(1);
      }

      return ribbonGroup;
    };

    // ----------------------------------------------------
    // ARCHITECTURAL ENTRANCE DOORWAYS & CAMPUS GATES
    // Students only enter and exit through these portals/gates (never from blocks)
    // ----------------------------------------------------
    const createEntranceDoorPortal = (
      x: number,
      y: number,
      z: number,
      rotY: number,
      label: string
    ) => {
      const portalGroup = new THREE.Group();
      portalGroup.position.set(x, y, z);
      portalGroup.rotation.y = rotY;

      // Outer Portal Architectural Architrave Frame (Bold Crimson Red)
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xb53c30, // PBR VITS crimson red portal frame
        roughness: 0.45,
        metalness: 0.1
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x112233,
        roughness: 0.1,
        metalness: 0.9,
        transparent: true,
        opacity: 0.85
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.3,
        metalness: 0.8
      });

      const portalW = 3.2;
      const portalH = 3.0;
      const frameThick = 0.22;

      // Left jamb
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(frameThick, portalH, 0.35), frameMat);
      jambL.position.set(-portalW / 2 + frameThick / 2, portalH / 2, 0);
      jambL.castShadow = true;
      portalGroup.add(jambL);

      // Right jamb
      const jambR = new THREE.Mesh(new THREE.BoxGeometry(frameThick, portalH, 0.35), frameMat);
      jambR.position.set(portalW / 2 - frameThick / 2, portalH / 2, 0);
      jambR.castShadow = true;
      portalGroup.add(jambR);

      // Top lintel / header
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(portalW, 0.45, 0.4), frameMat);
      lintel.position.set(0, portalH - 0.225, 0);
      lintel.castShadow = true;
      portalGroup.add(lintel);

      // Double Glass Door Panes
      const doorW = (portalW - frameThick * 2) / 2;
      const doorH = portalH - 0.55;
      const doorL = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.04, doorH, 0.08), glassMat);
      doorL.position.set(-doorW / 2, doorH / 2 + 0.05, 0);
      portalGroup.add(doorL);

      const doorR = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.04, doorH, 0.08), glassMat);
      doorR.position.set(doorW / 2, doorH / 2 + 0.05, 0);
      portalGroup.add(doorR);

      // Metallic handles
      const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), trimMat);
      handleL.position.set(-0.15, 1.25, 0.07);
      portalGroup.add(handleL);

      const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), trimMat);
      handleR.position.set(0.15, 1.25, 0.07);
      portalGroup.add(handleR);

      // Paved entrance threshold apron mat
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(portalW * 1.2, 0.08, 1.4),
        new THREE.MeshStandardMaterial({ color: 0xd4ceb8, roughness: 0.7 })
      );
      apron.position.set(0, 0.04, 0.6);
      apron.receiveShadow = true;
      portalGroup.add(apron);

      // Architectural Doorway Signboard above lintel
      const sCanvas = document.createElement('canvas');
      sCanvas.width = 512;
      sCanvas.height = 128;
      const sCtx = sCanvas.getContext('2d')!;
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.strokeStyle = '#b53c30';
      sCtx.lineWidth = 6;
      sCtx.strokeRect(4, 4, 504, 120);
      sCtx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
      sCtx.fillStyle = '#f8fafc';
      sCtx.textAlign = 'center';
      sCtx.textBaseline = 'middle';
      sCtx.fillText(label.toUpperCase(), 256, 64);

      const sTex = new THREE.CanvasTexture(sCanvas);
      const sMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 0.62),
        new THREE.MeshStandardMaterial({
          map: sTex,
          roughness: 0.3,
          metalness: 0.1,
          emissive: 0x112233,
          emissiveIntensity: 0.35,
        })
      );
      sMesh.position.set(0, portalH + 0.32, 0.22);
      portalGroup.add(sMesh);

      // Soft warm entrance downlight
      const downlight = new THREE.PointLight(0xffeedd, 0.7, 8);
      downlight.position.set(0, portalH - 0.1, 0.4);
      downlight.visible = lightingMode !== "daylight";
      streetLightSourcesRef.current.push(downlight);
      portalGroup.add(downlight);

      return portalGroup;
    };

    // Instantiate Entrance Door Portals at all building entries
    // 1. South-West Academic Wing Entrance Portal (concourse entry)
    pedestrianMasterGroup.add(createEntranceDoorPortal(-13.5, 0.285, 15.2, (5 * Math.PI) / 4 + Math.PI, 'SW Wing Entrance'));
    // 2. South-East Academic Wing Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(13.5, 0.285, 15.2, (7 * Math.PI) / 4 + Math.PI, 'SE Wing Entrance'));
    // 3. North-West Research Wing Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(-13.5, 0.285, -15.2, (3 * Math.PI) / 4 + Math.PI, 'NW Wing Entrance'));
    // 4. North-East Engineering Wing Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(13.5, 0.285, -15.2, Math.PI / 4 + Math.PI, 'NE Wing Entrance'));
    // 5. Central Rotunda Ground-Floor South Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(0, 0.285, 18.2, Math.PI, 'Rotunda Ground'));
    // 6. Central Rotunda Elevated Atrium Double Doors (Level 1, top of Grand Steps)
    pedestrianMasterGroup.add(createEntranceDoorPortal(0, 4.22, 17.6, Math.PI, 'Atrium Grand Entrance'));
    // 7. Northern Mechanical Workshop Pavilion Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(0, 0.285, -20.5, 0, 'Workshop Entrance'));
    // 8. Eastern Linear Annex Main Entrance Portal
    pedestrianMasterGroup.add(createEntranceDoorPortal(66.0, 0.285, 0, -Math.PI / 2, 'Annex Block'));

    // 9. Campus Main South Entrance Gate - Open Ornamental Wrought-Iron Gates
    const gateWingMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.85, roughness: 0.3 });
    const gateLeafL = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 0.15), gateWingMat);
    gateLeafL.position.set(-4.5, 1.4, 84.8);
    gateLeafL.rotation.y = 0.35; // swung open
    pedestrianMasterGroup.add(gateLeafL);

    const gateLeafR = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 0.15), gateWingMat);
    gateLeafR.position.set(4.5, 1.4, 84.8);
    gateLeafR.rotation.y = -0.35; // swung open
    pedestrianMasterGroup.add(gateLeafR);

    // ----------------------------------------------------
    // 1. DEFINITION OF PEDESTRIAN ROUTES (DOORS AND GATES ONLY)
    // Every route begins and ends strictly at an entrance doorway or the main campus gate
    // Crucially: paths NEVER cut through or enter any wing block or building wall!
    // ----------------------------------------------------

    // Route 0: Campus Main Gate (z=84.8) <-> Central Rotunda Ground South Doors (z=18.5)
    const routeGateToRotunda = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.285, 84.8),
      new THREE.Vector3(0, 0.285, 66.0),
      new THREE.Vector3(0, 0.285, 50.0),
      new THREE.Vector3(0, 0.285, 41.2),
      new THREE.Vector3(0, 0.285, 28.0),
      new THREE.Vector3(0, 0.285, 18.5),
    ], false, 'centripetal');

    // Route 1: Campus Main Gate (z=84.8) <-> Grand Curved Steps <-> 1st Floor Atrium Double Doors (z=17.6, y=4.22m)
    const routeGateToAtriumDoors = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.285, 84.8),
      new THREE.Vector3(0, 0.285, 66.0),
      new THREE.Vector3(0, 0.285, 41.2),
      new THREE.Vector3(0, 0.32, 38.5),
      new THREE.Vector3(0, 1.8, 28.5),
      new THREE.Vector3(0, 4.0, 19.8),
      new THREE.Vector3(0, 4.22, 17.6),
    ], false, 'centripetal');

    // Route 2: Campus Main Gate (z=84.8) <-> South-West Academic Wing Entrance Doors
    // Curves through Front West Plaza clear of SW Wing blocks
    const routeGateToSWWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.285, 84.8),
      new THREE.Vector3(0, 0.285, 66.0),
      new THREE.Vector3(-10.0, 0.285, 52.0),
      new THREE.Vector3(-16.0, 0.285, 36.0),
      new THREE.Vector3(-15.0, 0.285, 22.0),
      new THREE.Vector3(-13.5, 0.285, 15.5),
    ], false, 'centripetal');

    // Route 3: Campus Main Gate (z=84.8) <-> South-East Academic Wing Entrance Doors
    // Curves through Front East Plaza clear of SE Wing blocks
    const routeGateToSEWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.285, 84.8),
      new THREE.Vector3(0, 0.285, 66.0),
      new THREE.Vector3(10.0, 0.285, 52.0),
      new THREE.Vector3(16.0, 0.285, 36.0),
      new THREE.Vector3(15.0, 0.285, 22.0),
      new THREE.Vector3(13.5, 0.285, 15.5),
    ], false, 'centripetal');

    // Route 4: SW Wing Doors <-> NW Wing Doors via West Quad Promenade
    // Sweeps through open West Quad lawn completely outside both wings
    const routeSWToNWWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-13.5, 0.285, 15.5),
      new THREE.Vector3(-21.0, 0.285, 9.0),
      new THREE.Vector3(-32.0, 0.285, 0.0),
      new THREE.Vector3(-21.0, 0.285, -9.0),
      new THREE.Vector3(-13.5, 0.285, -15.5),
    ], false, 'centripetal');

    // Route 5: SE Wing Doors <-> NE Wing Doors via East Quad Promenade
    // Sweeps through open East Quad lawn completely outside both wings
    const routeSEToNEWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(13.5, 0.285, 15.5),
      new THREE.Vector3(21.0, 0.285, 9.0),
      new THREE.Vector3(32.0, 0.285, 0.0),
      new THREE.Vector3(21.0, 0.285, -9.0),
      new THREE.Vector3(13.5, 0.285, -15.5),
    ], false, 'centripetal');

    // Route 6: SW Wing Doors <-> Rotunda Concourse Doors <-> SE Wing Doors
    // Sweeps through Southern Concourse arc
    const routeSWToSEWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-13.5, 0.285, 15.5),
      new THREE.Vector3(-7.5, 0.285, 19.5),
      new THREE.Vector3(0, 0.285, 20.8),
      new THREE.Vector3(7.5, 0.285, 19.5),
      new THREE.Vector3(13.5, 0.285, 15.5),
    ], false, 'centripetal');

    // Route 7: NW Wing Doors <-> Workshop Pavilion Doors <-> NE Wing Doors
    // Sweeps through Northern Concourse arc
    const routeNWToNEWing = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-13.5, 0.285, -15.5),
      new THREE.Vector3(-7.5, 0.285, -19.5),
      new THREE.Vector3(0, 0.285, -20.5),
      new THREE.Vector3(7.5, 0.285, -19.5),
      new THREE.Vector3(13.5, 0.285, -15.5),
    ], false, 'centripetal');

    // Route 8: Rotunda Concourse Doors <-> Eastern Linear Annex Entrance Doors
    const routeRotundaToAnnex = new THREE.CatmullRomCurve3([
      new THREE.Vector3(20.5, 0.285, 0),
      new THREE.Vector3(34.0, 0.285, 0),
      new THREE.Vector3(50.0, 0.285, 0),
      new THREE.Vector3(66.0, 0.285, 0),
    ], false, 'centripetal');

    const allRoutes = [
      routeGateToRotunda,     // 0
      routeGateToAtriumDoors, // 1
      routeGateToSWWing,      // 2
      routeGateToSEWing,      // 3
      routeSWToNWWing,        // 4
      routeSEToNEWing,        // 5
      routeSWToSEWing,        // 6
      routeNWToNEWing,        // 7
      routeRotundaToAnnex,    // 8
    ];
    pedestrianRoutesRef.current = allRoutes;

    // 2. Physical Paved Walkway Meshes
    // (A) Rotunda Central Orbital Concourse Ring (Radius 19.0m to 22.4m, width 3.4m)
    const rotundaRingGeo = new THREE.RingGeometry(19.0, 22.4, 64);
    rotundaRingGeo.rotateX(-Math.PI / 2);
    const rotundaRing = new THREE.Mesh(rotundaRingGeo, pathPavingMat);
    rotundaRing.position.y = 0.285;
    rotundaRing.receiveShadow = true;
    pedestrianMasterGroup.add(rotundaRing);

    // Inner & Outer Stone Borders on Central Concourse
    const innerRingCurbGeo = new THREE.RingGeometry(18.75, 19.05, 64);
    innerRingCurbGeo.rotateX(-Math.PI / 2);
    const innerRingCurb = new THREE.Mesh(innerRingCurbGeo, pathBorderMat);
    innerRingCurb.position.y = 0.295;
    pedestrianMasterGroup.add(innerRingCurb);

    const outerRingCurbGeo = new THREE.RingGeometry(22.35, 22.65, 64);
    outerRingCurbGeo.rotateX(-Math.PI / 2);
    const outerRingCurb = new THREE.Mesh(outerRingCurbGeo, pathBorderMat);
    outerRingCurb.position.y = 0.295;
    pedestrianMasterGroup.add(outerRingCurb);

    // (B) Inter-Wing & Gate Paved Pathway Ribbons (Connecting all doors & gates)
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeGateToSWWing, 3.0, pathPavingMat, pathBorderMat, 32));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeGateToSEWing, 3.0, pathPavingMat, pathBorderMat, 32));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeSWToNWWing, 3.0, pathPavingMat, pathBorderMat, 36));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeSEToNEWing, 3.0, pathPavingMat, pathBorderMat, 36));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeSWToSEWing, 2.8, pathPavingMat, pathBorderMat, 28));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeNWToNEWing, 2.8, pathPavingMat, pathBorderMat, 30));
    pedestrianMasterGroup.add(createCurvedPathwayRibbon(routeRotundaToAnnex, 2.8, pathPavingMat, pathBorderMat, 20));

    // (C) Pathway Lighting Bollards along Garden Walks
    const createBollard = (x: number, z: number) => {
      const bollard = new THREE.Group();
      bollard.position.set(x, 0.285, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), bollardMetalMat);
      post.position.y = 0.4;
      bollard.add(post);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 8), bollardLightMat);
      cap.position.y = 0.82;
      bollard.add(cap);
      return bollard;
    };

    const bollardPositions: [number, number][] = [
      [-32, 14], [-38, 0], [-32, -14], // West Quad
      [32, 14], [38, 0], [32, -14],    // East Quad
      [-18, 36], [18, 36],             // Front Plaza
      [-10, -22], [10, -22],           // North Crossway
    ];
    bollardPositions.forEach(([bx, bz]) => {
      pedestrianMasterGroup.add(createBollard(bx, bz));
    });

    // (D) Contemporary Campus Park Benches along Quad Walks
    const createBench = (x: number, z: number, rotationY = 0) => {
      const bench = new THREE.Group();
      bench.position.set(x, 0.285, z);
      bench.rotation.y = rotationY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.55), benchWoodMat);
      seat.position.y = 0.45;
      bench.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 0.06), benchWoodMat);
      back.position.set(0, 0.72, -0.24);
      bench.add(back);
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.55), benchMetalMat);
      leg1.position.set(-0.9, 0.225, 0);
      bench.add(leg1);
      const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.55), benchMetalMat);
      leg2.position.set(0.9, 0.225, 0);
      bench.add(leg2);
      return bench;
    };

    pedestrianMasterGroup.add(createBench(-36, 6, Math.PI / 4));
    pedestrianMasterGroup.add(createBench(-36, -6, -Math.PI / 4));
    pedestrianMasterGroup.add(createBench(36, 6, -Math.PI / 4));
    pedestrianMasterGroup.add(createBench(36, -6, Math.PI / 4));

    // 3. Dynamic Animated Student Pedestrian Figures
    const studentShirtColors = [
      0x1e3a8a, // Navy Blue
      0x991b1b, // Crimson Red
      0x0f766e, // Teal
      0x15803d, // Forest Green
      0xb45309, // Amber Gold
      0x475569, // Slate
      0xf8fafc, // Off-White
      0x6b21a8, // Indigo
    ];
    const studentPantsColors = [
      0x1e293b, // Dark Denim
      0x334155, // Blue Jeans
      0x78716c, // Khaki
      0x0f172a, // Black
    ];
    const studentSkinColors = [
      0xdfb190, 0xc68642, 0x8d5524, 0xf1c27d, 0x5c3818
    ];
    const studentHairColors = [
      0x1c1917, 0x292524, 0x451a03, 0x171717
    ];

    const createStudentFigure = (
      shirtColor: number,
      pantsColor: number,
      skinColor: number,
      hairColor: number
    ) => {
      const figure = new THREE.Group();

      const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
      const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
      const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
      const bagMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });

      // Head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), skinMat);
      head.position.y = 1.58;
      head.castShadow = true;
      figure.add(head);

      // Hair
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.65),
        hairMat
      );
      hair.position.y = 1.60;
      hair.castShadow = true;
      figure.add(hair);

      // Torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.20), shirtMat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      figure.add(torso);

      // Backpack
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.12), bagMat);
      bag.position.set(0, 1.18, -0.14);
      bag.castShadow = true;
      figure.add(bag);

      // Left Arm
      const armLGroup = new THREE.Group();
      armLGroup.position.set(-0.20, 1.34, 0);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), shirtMat);
      armL.position.y = -0.21;
      armLGroup.add(armL);
      figure.add(armLGroup);

      // Right Arm
      const armRGroup = new THREE.Group();
      armRGroup.position.set(0.20, 1.34, 0);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), shirtMat);
      armR.position.y = -0.21;
      armRGroup.add(armR);
      figure.add(armRGroup);

      // Left Leg
      const legLGroup = new THREE.Group();
      legLGroup.position.set(-0.09, 0.90, 0);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.74, 0.10), pantsMat);
      legL.position.y = -0.37;
      legL.castShadow = true;
      legLGroup.add(legL);
      const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.18), shoeMat);
      shoeL.position.set(0, -0.73, 0.03);
      legLGroup.add(shoeL);
      figure.add(legLGroup);

      // Right Leg
      const legRGroup = new THREE.Group();
      legRGroup.position.set(0.09, 0.90, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.74, 0.10), pantsMat);
      legR.position.y = -0.37;
      legR.castShadow = true;
      legRGroup.add(legR);
      const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.18), shoeMat);
      shoeR.position.set(0, -0.73, 0.03);
      legRGroup.add(shoeR);
      figure.add(legRGroup);

      return {
        mesh: figure,
        armL: armLGroup,
        armR: armRGroup,
        legL: legLGroup,
        legR: legRGroup,
      };
    };

    // Instantiate 36 students distributed across all 9 routes
    const totalStudents = 36;
    const studentsList: StudentEntity[] = [];

    // Distribution across all 9 routes (4 students per route)
    const routeAssignments = [
      0, 0, 0, 0, // 4 on Main Gate <-> Rotunda Ground Doors
      1, 1, 1, 1, // 4 on Main Gate <-> Grand Steps <-> Atrium Double Doors
      2, 2, 2, 2, // 4 on Main Gate <-> SW Academic Wing Doors
      3, 3, 3, 3, // 4 on Main Gate <-> SE Academic Wing Doors
      4, 4, 4, 4, // 4 on West Quad Promenade (SW <-> NW)
      5, 5, 5, 5, // 4 on East Quad Promenade (SE <-> NE)
      6, 6, 6, 6, // 4 on Rotunda South Concourse (SW <-> Rotunda <-> SE)
      7, 7, 7, 7, // 4 on North Academic Crossway (NW <-> Workshop <-> NE)
      8, 8, 8, 8, // 4 on East Annex Promenade
    ];

    for (let i = 0; i < totalStudents; i++) {
      const shirt = studentShirtColors[i % studentShirtColors.length];
      const pants = studentPantsColors[i % studentPantsColors.length];
      const skin = studentSkinColors[i % studentSkinColors.length];
      const hair = studentHairColors[i % studentHairColors.length];

      const studentParts = createStudentFigure(shirt, pants, skin, hair);
      animatedFlow.add(studentParts.mesh);

      const rIndex = routeAssignments[i] ?? 0;
      // Stagger progress cleanly along route (between 0.05 and 0.95 so none spawn inside walls)
      const initialProgress = 0.08 + ((i % 4) * 0.26);
      const speed = 0.015 + (i % 4) * 0.003;
      const direction = i % 2 === 0 ? 1 : -1;
      const offsetZ = ((i % 3) - 1) * 0.38; // -0.38m, 0m, +0.38m
      const walkCadence = 0.92 + (i % 3) * 0.06;

      studentsList.push({
        mesh: studentParts.mesh,
        routeIndex: rIndex,
        progress: initialProgress,
        speed,
        direction,
        offsetZ,
        walkCadence,
        legL: studentParts.legL,
        legR: studentParts.legR,
        armL: studentParts.armL,
        armR: studentParts.armR,
        isInside: false,
        doorWaitTime: 0,
      });
    }
    studentsRef.current = studentsList;

    // 4. Luminous Traffic Flow Pulses (Dynamic Flow Streams)
    const totalPulses = 100;
    const pulseGeo = new THREE.BoxGeometry(0.24, 0.06, 0.9);
    const pulseMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00a8cc,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.6
    });
    const flowInstancedMesh = new THREE.InstancedMesh(pulseGeo, pulseMat, totalPulses);
    flowInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    animatedFlow.add(flowInstancedMesh);
    flowPulsesMeshRef.current = flowInstancedMesh;

    const pulsesList: FlowPulseEntity[] = [];
    for (let p = 0; p < totalPulses; p++) {
      const rIdx = p % allRoutes.length;
      pulsesList.push({
        routeIndex: rIdx,
        progress: (p / totalPulses) % 1.0,
        speed: 0.035 + (p % 4) * 0.006
      });
    }
    flowPulsesRef.current = pulsesList;

    // ----------------------------------------------------
    // SECTION 8: DYNAMIC WEATHER SIMULATION (RAIN & ATMOSPHERIC FOG)
    // ----------------------------------------------------
    const weatherMasterGroup = new THREE.Group();
    weatherMasterGroup.name = 'campus_weather_master';
    scene.add(weatherMasterGroup);

    // 1. Dynamic Light Rain Particle System
    const rainGroup = new THREE.Group();
    rainGroup.name = 'rain_system';
    weatherMasterGroup.add(rainGroup);
    rainGroupRef.current = rainGroup;

    // Custom elongated raindrop streak canvas texture
    const rainCanvas = document.createElement('canvas');
    rainCanvas.width = 32;
    rainCanvas.height = 128;
    const rCtx = rainCanvas.getContext('2d')!;
    const rGrad = rCtx.createLinearGradient(16, 0, 16, 128);
    rGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    rGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.35)');
    rGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.95)');
    rGrad.addColorStop(1, 'rgba(255, 255, 255, 1)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.ellipse(16, 64, 5, 58, 0, 0, Math.PI * 2);
    rCtx.fill();
    const rainDropTex = new THREE.CanvasTexture(rainCanvas);

    const rainCount = 4200;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3 + 0] = (Math.random() - 0.5) * 220; // X: -110 to 110
      rainPositions[i * 3 + 1] = 0.5 + Math.random() * 55;    // Y: 0.5 to 55.5
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 220; // Z: -110 to 110
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    rainGeoRef.current = rainGeo;

    const rainMat = new THREE.PointsMaterial({
      map: rainDropTex,
      size: 0.95,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      color: 0xd0e2f2,
    });
    rainMatRef.current = rainMat;

    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainGroup.add(rainPoints);

    // Ground splash ripples
    const splashCount = 75;
    const splashGeo = new THREE.RingGeometry(0.08, 0.24, 16);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const splashesMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
    splashesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rainGroup.add(splashesMesh);
    rainSplashesRef.current = splashesMesh;

    const splashData: { x: number; z: number; scale: number; maxScale: number; speed: number }[] = [];
    const dummySplash = new THREE.Object3D();
    for (let s = 0; s < splashCount; s++) {
      const sx = (Math.random() - 0.5) * 190;
      const sz = (Math.random() - 0.5) * 190;
      splashData.push({
        x: sx,
        z: sz,
        scale: Math.random() * 0.8 + 0.2,
        maxScale: 1.2 + Math.random() * 0.6,
        speed: 1.8 + Math.random() * 1.4,
      });
      dummySplash.position.set(sx, 0.285, sz);
      dummySplash.scale.set(0.1, 1, 0.1);
      dummySplash.updateMatrix();
      splashesMesh.setMatrixAt(s, dummySplash.matrix);
    }
    rainSplashesDataRef.current = splashData;
    splashesMesh.instanceMatrix.needsUpdate = true;
    rainGroup.visible = false;

    // 2. Atmospheric Low-Altitude Rolling Fog Mist Discs
    const fogGroup = new THREE.Group();
    fogGroup.name = 'fog_planes_system';
    weatherMasterGroup.add(fogGroup);
    fogPlanesGroupRef.current = fogGroup;

    // Soft radial mist texture
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 256;
    mistCanvas.height = 256;
    const mCtx = mistCanvas.getContext('2d')!;
    const mGrad = mCtx.createRadialGradient(128, 128, 12, 128, 128, 126);
    mGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    mGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.6)');
    mGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.15)');
    mGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 256, 256);
    const mistTex = new THREE.CanvasTexture(mistCanvas);

    const numFogPlanes = 18;
    const fogPlanesData: { mesh: THREE.Mesh; rotSpeed: number; driftX: number; driftZ: number; bound: number }[] = [];

    for (let f = 0; f < numFogPlanes; f++) {
      const planeRadius = 32 + (f % 5) * 4;
      const fGeo = new THREE.PlaneGeometry(planeRadius, planeRadius);
      fGeo.rotateX(-Math.PI / 2);
      const fMat = new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
        color: 0xedf3f8,
      });

      const fMesh = new THREE.Mesh(fGeo, fMat);
      const fx = ((f % 6) - 2.5) * 32 + (Math.random() - 0.5) * 12;
      const fz = (Math.floor(f / 6) - 1) * 45 + (Math.random() - 0.5) * 12;
      const fy = 1.2 + (f % 4) * 0.7; // Hovering between 1.2m and 3.3m
      fMesh.position.set(fx, fy, fz);
      fMesh.rotation.y = Math.random() * Math.PI * 2;
      fogGroup.add(fMesh);

      fogPlanesData.push({
        mesh: fMesh,
        rotSpeed: 0.02 + (f % 4) * 0.012,
        driftX: (f % 2 === 0 ? 1 : -1) * (0.8 + (f % 3) * 0.4),
        driftZ: (f % 3 === 0 ? 1 : -1) * (0.4 + (f % 2) * 0.3),
        bound: 110,
      });
    }
    fogPlanesDataRef.current = fogPlanesData;
    fogGroup.visible = false;
  };

  // 3. Update 2D Screen Hotspot Pin Coordinates
  const updateHotspotProjections = (camera: THREE.Camera, width: number, height: number) => {
    const tempV = new THREE.Vector3();

    CAMPUS_BUILDINGS.forEach((b) => {
      tempV.set(b.cameraTarget[0], b.cameraTarget[1] + 2.5, b.cameraTarget[2]);
      tempV.project(camera);

      // Check if in front of camera
      const visible = tempV.z > -1 && tempV.z < 1;
      const x = ((tempV.x + 1) * width) / 2;
      const y = ((-tempV.y + 1) * height) / 2;

      const pin = pins.current.get(b.id);
      if (pin) {
        pin.hidden = !visible || x < 15 || x > width - 15 || y < 15 || y > height;
        pin.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;
      }
    });
  };

  // 4. Update Lighting Mode Changes (Day, Golden Hour, Night)
  useEffect(() => {
    if (!lightsRef.current || !sceneRef.current) return;
    const { dirLight, hemiLight, ambientLight, signLight, entranceLight } = lightsRef.current;
    const scene = sceneRef.current;

    const isDay = lightingMode === 'daylight';
    const isDusk = lightingMode === 'goldenHour';
    const isNight = lightingMode === 'duskNight';

    // 1. Update Road Median Street Light Luminaire Lenses
    streetLightLensesRef.current.forEach((mat) => {
      if (isDay) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      } else if (isDusk) {
        // Warm radiant amber glow at dusk
        mat.emissive.setHex(0xff9933);
        mat.emissiveIntensity = 2.4;
      } else {
        // High-intensity crisp warm-white illumination in dark mode
        mat.emissive.setHex(0xfffae5);
        mat.emissiveIntensity = 3.6;
      }
    });

    // 2. Update Dynamic Three.js PointLights for Road Street Lighting
    streetLightSourcesRef.current.forEach((pl) => {
      pl.visible = !isDay;
      if (isDay) {
        pl.intensity = 0;
      } else if (isDusk) {
        pl.color.setHex(0xffa244);
        pl.intensity = 1.35;
      } else {
        pl.color.setHex(0xffeedd);
        pl.intensity = 2.4;
      }
    });

    // 3. Update Luminous Ground Light Puddles on Road Asphalt
    streetLightPuddlesRef.current.forEach((mat) => {
      if (isDay) {
        mat.opacity = 0;
      } else if (isDusk) {
        mat.color.setHex(0xffa84a);
        mat.opacity = 0.48;
      } else {
        mat.color.setHex(0xfff0c2);
        mat.opacity = 0.82;
      }
    });

    // 4. Update Bike Parking Canopy Downlights
    parkingDownlightsRef.current.forEach(({ light, meshMat }) => {
      light.visible = !isDay;
      if (isDay) {
        meshMat.emissive.setHex(0x000000);
        meshMat.emissiveIntensity = 0;
        light.intensity = 0;
      } else if (isDusk) {
        meshMat.emissive.setHex(0xffaa44);
        meshMat.emissiveIntensity = 1.8;
        light.color.setHex(0xffaa44);
        light.intensity = 0.85;
      } else {
        meshMat.emissive.setHex(0xffeedd);
        meshMat.emissiveIntensity = 2.6;
        light.color.setHex(0xffeedd);
        light.intensity = 1.5;
      }
    });

    // 5. Update Dynamic Weather Effects & Surface Sheen responding to lightingMode
    const isRain = weatherEffect === 'rain';
    const isFog = weatherEffect === 'fog';

    // Visibility and color of Rain system
    if (rainGroupRef.current && rainMatRef.current) {
      rainGroupRef.current.visible = isRain;
      if (isRain) {
        if (isDay) {
          // Daylight rain: cool silver-blue overcast droplets
          rainMatRef.current.color.setHex(0xd0e2f2);
          rainMatRef.current.opacity = 0.68;
        } else if (isDusk) {
          // Golden hour dusk rain: glistening warm amber/golden droplets catching setting sun
          rainMatRef.current.color.setHex(0xffcc88);
          rainMatRef.current.opacity = 0.82;
        } else {
          // Night dark mode rain: illuminated cyan/blue-silver raindrops reflecting street lights
          rainMatRef.current.color.setHex(0x99ccff);
          rainMatRef.current.opacity = 0.72;
        }
      }
    }

    // Visibility and opacity of low-altitude rolling mist planes
    if (fogPlanesGroupRef.current) {
      fogPlanesGroupRef.current.visible = isFog || isRain;
      fogPlanesDataRef.current.forEach((fp) => {
        const mat = fp.mesh.material as THREE.MeshBasicMaterial;
        if (isFog) {
          if (isDay) {
            mat.color.setHex(0xebf2f8);
            mat.opacity = 0.38;
          } else if (isDusk) {
            mat.color.setHex(0xfdb77a);
            mat.opacity = 0.44;
          } else {
            mat.color.setHex(0x122442);
            mat.opacity = 0.36;
          }
        } else if (isRain) {
          // Light ground mist during rain
          if (isDay) {
            mat.color.setHex(0xc2d1de);
            mat.opacity = 0.16;
          } else if (isDusk) {
            mat.color.setHex(0xf4ab82);
            mat.opacity = 0.22;
          } else {
            mat.color.setHex(0x0c1a30);
            mat.opacity = 0.18;
          }
        } else {
          mat.opacity = 0;
        }
      });
    }

    // Wet Surface Sheen: Adjust asphalt road and turf materials during rain
    const { roadMat, turfMat } = weatherMaterialsRef.current;
    if (roadMat) {
      if (isRain) {
        roadMat.roughness = 0.26; // Glossy wet asphalt reflecting light
        roadMat.metalness = 0.35;
      } else {
        roadMat.roughness = 0.80; // Dry asphalt
        roadMat.metalness = 0.10;
      }
    }
    if (turfMat) {
      if (isRain) {
        turfMat.roughness = 0.50; // Wet glistening lawn
      } else {
        turfMat.roughness = 0.88;
      }
    }

    // Atmospheric Sky Background, Fog, and Sun/Moon Directional Light
    if (isDay) {
      if (isRain) {
        // Overcast stormy daylight
        scene.background = new THREE.Color(0x7c8c9b);
        scene.fog = new THREE.FogExp2(0x7c8c9b, 0.0085);
        dirLight.color.setHex(0xb5c6d6);
        dirLight.intensity = 1.15;
        hemiLight.intensity = 0.65;
        ambientLight.intensity = 0.42;
      } else if (isFog) {
        // Morning coastal / valley mist
        scene.background = new THREE.Color(0xc6d3de);
        scene.fog = new THREE.FogExp2(0xc6d3de, 0.0165);
        dirLight.color.setHex(0xf5eedd);
        dirLight.intensity = 0.95;
        hemiLight.intensity = 0.95;
        ambientLight.intensity = 0.55;
      } else {
        // Clear daylight
        scene.background = new THREE.Color(0xdce7f0);
        scene.fog = new THREE.FogExp2(0xdce7f0, 0.0032);
        dirLight.color.setHex(0xfff6e8);
        dirLight.intensity = 1.85;
        hemiLight.intensity = 0.85;
        ambientLight.intensity = 0.35;
      }
      dirLight.position.set(70, 95, 60);
      signLight.intensity = 0.3;
      entranceLight.intensity = 0.6;

      // Reset window emission
      windowMeshesRef.current.forEach((w) => {
        (w.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x000000);
      });
      if (signMeshRef.current) {
        (signMeshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25;
      }
    } else if (isDusk) {
      if (isRain) {
        // Radiant sunset rain shower
        scene.background = new THREE.Color(0xd68054);
        scene.fog = new THREE.FogExp2(0xd68054, 0.0095);
        dirLight.color.setHex(0xff7722);
        dirLight.intensity = 1.85;
        hemiLight.intensity = 0.50;
        ambientLight.intensity = 0.45;
      } else if (isFog) {
        // Thick sunset dust & haze
        scene.background = new THREE.Color(0xde7f48);
        scene.fog = new THREE.FogExp2(0xde7f48, 0.0175);
        dirLight.color.setHex(0xff6015);
        dirLight.intensity = 1.35;
        hemiLight.intensity = 0.75;
        ambientLight.intensity = 0.58;
      } else {
        // Clear sunset
        scene.background = new THREE.Color(0xf2cfab);
        scene.fog = new THREE.FogExp2(0xf2cfab, 0.004);
        dirLight.color.setHex(0xffa755);
        dirLight.intensity = 2.1;
        hemiLight.intensity = 0.6;
        ambientLight.intensity = 0.45;
      }
      dirLight.position.set(85, 38, 70); // low warm sun
      signLight.intensity = 0.7;
      entranceLight.intensity = 1.0;

      windowMeshesRef.current.forEach((w) => {
        (w.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x221105);
      });
      if (signMeshRef.current) {
        (signMeshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6;
      }
    } else if (isNight) {
      if (isRain) {
        // Stormy nocturnal downpour with glistening street reflections
        scene.background = new THREE.Color(0x030710);
        scene.fog = new THREE.FogExp2(0x060f1c, 0.0110);
        dirLight.color.setHex(0x1e2c44);
        dirLight.intensity = 0.18;
        hemiLight.intensity = 0.16;
        ambientLight.intensity = 0.22;
      } else if (isFog) {
        // Atmospheric noir midnight fog
        scene.background = new THREE.Color(0x050c18);
        scene.fog = new THREE.FogExp2(0x050c18, 0.0205);
        dirLight.color.setHex(0x182438);
        dirLight.intensity = 0.15;
        hemiLight.intensity = 0.28;
        ambientLight.intensity = 0.32;
      } else {
        // Clear night
        scene.background = new THREE.Color(0x08101e);
        scene.fog = new THREE.FogExp2(0x08101e, 0.005);
        dirLight.color.setHex(0x334466);
        dirLight.intensity = 0.3; // moonlight
        hemiLight.intensity = 0.2;
        ambientLight.intensity = 0.25;
      }
      dirLight.position.set(-60, 80, -50);
      signLight.intensity = 2.5; // glowing "PBR VITS" red neon!
      entranceLight.intensity = 2.8; // warm rotunda atrium entrance glow

      // Windows glow with warm interior light
      windowMeshesRef.current.forEach((w) => {
        (w.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xffbb55);
      });
      if (signMeshRef.current) {
        (signMeshRef.current.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xff1111);
        (signMeshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8;
      }
    }
  }, [lightingMode, weatherEffect]);

  // 5. Toggle Solar Heatmap on Panels
  useEffect(() => {
    solarPanelsRef.current.forEach((panel) => {
      const mat = panel.material as THREE.MeshStandardMaterial;
      if (showSolarHeatmap) {
        mat.color.setHex(0xff6a00);
        mat.emissive.setHex(0x992200);
        mat.emissiveIntensity = 0.55;
      } else {
        mat.color.setHex(0x0c1e36);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    });
  }, [showSolarHeatmap]);

  // 6. Toggle Wireframe
  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => (m.wireframe = wireframe));
        } else {
          obj.material.wireframe = wireframe;
        }
      }
    });
  }, [wireframe, interiorReady]);

  // 7. Toggle Orthographic / Perspective Camera Mode
  useEffect(() => {
    if (!controlsRef.current || !perspCameraRef.current || !orthoCameraRef.current) return;
    const currentCam = isOrtho ? orthoCameraRef.current : perspCameraRef.current;
    const prevCam = isOrtho ? perspCameraRef.current : orthoCameraRef.current;

    if (controlsRef.current.object === currentCam) return;
    currentCam.position.copy(prevCam.position);
    controlsRef.current.object = currentCam;
    controlsRef.current.update();
  }, [isOrtho]);

  // 8. Handle Camera Preset / Target Transition
  useEffect(() => {
    targetCamPos.current.set(...activePreset.position);
    targetLookAt.current.set(...activePreset.target);
    isTransitioning.current = true;
  }, [activePreset]);

  // 9. When a building is selected, smoothly focus camera
  useEffect(() => {
    if (selectedBuilding && !interiorActive) {
      targetCamPos.current.set(...selectedBuilding.cameraPosition);
      if (selectedBuilding.category === 'academic') {
        const [x,,z] = selectedBuilding.cameraTarget;
        targetCamPos.current.set(x + Math.sign(x)*47, 45, z - Math.sign(z)*22);
      }
      targetLookAt.current.set(...selectedBuilding.cameraTarget);
      isTransitioning.current = true;
    }
  }, [selectedBuilding, interiorActive]);

  useEffect(() => {
    if (!interiorActive || interiorReady) return;
    let canceled = false;
    setLoadError(false);
    const load=first ? import('./FirstFloor3D').then(m=>m.buildFirstFloor)
      : import('./SouthEastWingInterior3D').then(m=>m.buildSouthEastWingInterior);
    load.then(build => {
      if (canceled) return;
      const controller=build(buildingMeshesRef.current.get('wing_se') as THREE.Group);
      controller.interiorGroup.visible=false;
      setInteriors(prev=>({...prev,[level]:controller}));
    }).catch(() => { if (!canceled) setLoadError(true); });
    return () => { canceled = true; };
  }, [interiorActive, interiorReady, attempt, level]);

  useEffect(() => {
    if(!selectedBuilding||interiorActive||!sceneRef.current)return;
    dirty.current=true;
    const id=selectedBuilding.id;
    if(id==='solar_plant'){
      const outlines=solarPanelsRef.current.map(panel=>{
        const helper=new THREE.Box3Helper(new THREE.Box3().setFromObject(panel),0xffcb52);
        helper.raycast=()=>{};
        sceneRef.current!.add(helper);
        return helper;
      });
      return ()=>{for(const h of outlines){h.removeFromParent();h.dispose()}};
    }
    const building=buildingMeshesRef.current.get(id);
    if (!building || interiorActive || !sceneRef.current) return;
    const box = new THREE.Box3().setFromObject(building);
    const outline = new THREE.Box3Helper(box, 0xffac27);
    outline.raycast = () => {};
    sceneRef.current.add(outline);
    // One disposable highlight in the selected mesh's local coordinate system.
    // It marks the storey envelope only, without inventing room footprints.
    let band:THREE.Mesh|undefined;
    if(floor>=0&&floor<selectedBuilding.floors&&['academic','core','annex','workshop'].includes(selectedBuilding.category)){
      const wing=id.startsWith('wing_'),core=id==='rotunda',annex=id==='annex_east';
      const height=core?16.5/4:annex?3.8:wing?4.2:9;
      const geometry=core?new THREE.CylinderGeometry(18.3,18.3,height,8,1,true,Math.PI/8)
        :new THREE.BoxGeometry(wing?49.8:annex?12:31,height,wing?14.5:annex?74.5:28);
      band=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0x45edfc,transparent:true,
        opacity:.28,depthWrite:false,depthTest:false,side:THREE.FrontSide}));
      band.position.set(wing?40.3:0,height*(floor+.5),0);
      band.renderOrder=8;
      band.raycast=()=>{};
      building.add(band);
    }
    return ()=>{
      if(band){band.removeFromParent();band.geometry.dispose();(band.material as THREE.Material).dispose()}
      outline.removeFromParent();outline.dispose();
    };
  }, [selectedBuilding,interiorActive,floor]);

  // 9b. South-East Radial Wing Interior mode and Cutaway controls
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.minDistance = interiorActive ? 0.6 : 8;
    if (interiorControllerRef.current) interiorControllerRef.current.interiorGroup.visible=false;
    interiorControllerRef.current=interiors[level] ?? null;
    if (interiorControllerRef.current) interiorControllerRef.current.interiorGroup.visible=!!interiorActive;
    if (wingSEUpperGroupRef.current) {
      wingSEUpperGroupRef.current.visible = !interiorActive || !interiorReady;
    }
    if (wingSEGfShellGroupRef.current) {
      wingSEGfShellGroupRef.current.visible = first || !interiorActive || !interiorReady;
    }
    if (interiorControllerRef.current) {
      interiorControllerRef.current.setCutawayMode(isCutaway);
      interiorControllerRef.current.setHighlightedRoom(activeRoomId ?? null);
    }
  }, [interiorActive, isCutaway, activeRoomId, interiorReady, interiors, level]);

  // 9c. Handle Interior Room Camera Transition
  useEffect(() => {
    if (interiorActive && activeRoomId) {
      const room = (first ? FIRST_FLOOR : SOUTH_EAST_WING_ROOMS).find((r) => r.id === activeRoomId);
      if (room) {
        targetCamPos.current.set(...room.cameraPosition);
        if (room.id === 'floor_plan') targetCamPos.current.set(14, 53, 41);
        if (room.id === 'first_plan') {
          const aspect=perspCameraRef.current?.aspect || 1;
          const angle=(perspCameraRef.current?.fov || 38) * Math.PI / 360;
          targetCamPos.current.y=Math.max(40, 5 + 25 / (aspect * Math.tan(angle)));
        }
        targetLookAt.current.set(...room.cameraTarget);
        isTransitioning.current = true;
      }
    }
  }, [interiorActive, activeRoomId]);

  // 10. Toggle Pedestrian Flow Visibility
  useEffect(() => {
    if (pedestrianGroupRef.current) {
      pedestrianGroupRef.current.visible = !!showPedestrianFlow;
    }
  }, [showPedestrianFlow]);

  // 11. Screenshot snapshot exporter
  const takeHighResSnapshot = useCallback(() => {
    if (!rendererRef.current || !sceneRef.current || !canvasRef.current) return;
    const renderCam = isOrtho ? orthoCameraRef.current : perspCameraRef.current;
    if (!renderCam) return;

    rendererRef.current.render(sceneRef.current, renderCam);
    canvasRef.current.toBlob(blob => {
      if (!blob) return;
      const dataUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.download = `pbr_vits_3d_campus_digital_twin_${lightingMode}.png`;
    link.href = dataUrl;
    link.click();
    setTimeout(() => URL.revokeObjectURL(dataUrl), 1000);
    }, 'image/png');
  }, [isOrtho, lightingMode]);

  useEffect(() => {
    if (onTakeScreenshotReady) {
      onTakeScreenshotReady(takeHighResSnapshot);
    }
  }, [onTakeScreenshotReady, takeHighResSnapshot]);

  // 12. Canvas Raycast Click to Select Building or Interior Room
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !rendererRef.current || !sceneRef.current) return;
    if (Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 5) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    const renderCam = isOrtho ? orthoCameraRef.current : perspCameraRef.current;
    if (!renderCam) return;

    raycaster.setFromCamera(new THREE.Vector2(x, y), renderCam);
    if (interiorActive) {
      const zones = interiorControllerRef.current?.roomHitMeshes ?? [];
      const hits = raycaster.intersectObjects(zones, false);
      const room = hits.find(hit => !['floor_plan','first_plan'].includes(hit.object.userData.roomId)) ?? hits[0];
      if (room) onSelectInteriorRoom?.(room.object.userData.roomId);
      return;
    }
    const targets = Array.from(buildingMeshesRef.current.values());
    const intersects = raycaster.intersectObjects(targets, true).filter(hit => {
      for (let node: THREE.Object3D | null = hit.object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });

    if (intersects.length > 0) {
      const surface=intersects[0].object;
      if(surface instanceof THREE.Mesh&&['solar_plant','solar_rack'].includes(surface.material?.name)){
        onSelectBuilding(CAMPUS_BUILDINGS.find(b=>b.id==='solar_plant')!);
        return;
      }
      // Find parent building group name
      let obj: THREE.Object3D | null = intersects[0].object;
      while (obj && obj !== sceneRef.current) {
        if (obj.name && buildingMeshesRef.current.has(obj.name)) {
          const match = CAMPUS_BUILDINGS.find((b) => b.id === obj?.name);
          if (match) {
            onSelectBuilding(match);
            return;
          }
        }
        obj = obj.parent;
      }
    }
  };

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full overflow-hidden select-none bg-slate-950">
      <canvas
        ref={canvasRef}
        onPointerDown={e => { drag.current = {x:e.clientX, y:e.clientY}; }}
        onClick={handleCanvasClick}
        className="w-full h-full cursor-grab active:cursor-grabbing block"
      />

      {interiorActive && !interiorReady && <div className="pill absolute top-1/2 left-1/4" role="status">
        {loadError ? <button onClick={() => setAttempt(n => n+1)}>Interior unavailable · Retry</button> : 'Loading interior…'}
      </div>}
      {showLabels && !interiorActive && CAMPUS_BUILDINGS.map(b =>
        <button className="map-pin" key={b.id} aria-label={b.name} aria-pressed={selectedBuilding?.id === b.id}
          ref={el => { if (el) pins.current.set(b.id, el); else pins.current.delete(b.id); }}
          onClick={() => onSelectBuilding(b)}>{b.code}</button>)}
    </div>
  );
};


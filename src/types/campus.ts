export interface BuildingInfo {
  id: string;
  name: string;
  code: string;
  category: 'core' | 'academic' | 'workshop' | 'annex' | 'energy' | 'landscape';
  floors: number;
  heightMeters: number;
  areaSqFt: number;
  orientation: string;
  description: string;
  features: string[];
  cameraTarget: [number, number, number];
  cameraPosition: [number, number, number];
}

export type LightingMode = 'daylight' | 'goldenHour' | 'duskNight';

export type WeatherEffect = 'clear' | 'rain' | 'fog';

export type DashboardTheme = 'tactical' | 'cyber' | 'emerald' | 'stealth';

export type CameraPresetId = 
  | 'isometric' 
  | 'topDown' 
  | 'frontEntrance' 
  | 'swAngle' 
  | 'neWorkshop' 
  | 'eastAnnex'
  | 'bikeParking';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  isOrtho?: boolean;
}

export interface BuildingTelemetry {
  buildingId: string;
  occupancy: number;
  maxOccupancy: number;
  solarGenerationKw: number;
  powerDrawKw: number;
  tempCelsius: number;
  humidityPercent: number;
  co2Ppm: number;
  status: 'optimal' | 'normal' | 'peak' | 'warning';
}

export interface PathwayFlowData {
  routeId: string;
  name: string;
  flowRatePerMin: number;
  densityPercent: number;
  congestionLevel: 'free' | 'moderate' | 'busy';
}

export interface CampusAlert {
  id: string;
  timestamp: string;
  type: 'info' | 'success' | 'warning';
  system: string;
  message: string;
  buildingId?: string;
}

export type InteriorRoomId =
  | 'first_plan' | 'computer_a' | 'computer_b'
  | 'floor_plan'
  | 'hod_office'
  | 'classroom_cr101'
  | 'classroom_cr102'
  | 'classroom_cr103'
  | 'electronics_lab'
  | 'corridor_main'
  | 'staircase_lobby';

export interface InteriorRoomInfo {
  id: InteriorRoomId;
  name: string;
  code: string;
  department: string;
  occupancy: number;
  capacity: number;
  status: string;
  description: string;
  features: string[];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

/**
 * Real-time dynamic occupancy simulation and student density data
 * for PBR VITS campus buildings.
 */

export type DensityLevel = 'low' | 'medium' | 'high';

export interface ZoneOccupancy {
  name: string;
  occupancy: number;
  capacity: number;
  percent: number;
  densityLevel: DensityLevel;
}

export interface BuildingOccupancyData {
  buildingId: string;
  name: string;
  currentOccupancy: number;
  maxOccupancy: number;
  occupancyPercent: number;
  densityLevel: DensityLevel;
  trend: 'rising' | 'steady' | 'falling';
  statusText: string;
  activeLecturesOrSessions: number;
  flowRatePerMin: number;
  peakHour: string;
  zones: ZoneOccupancy[];
}

export type DensityScenario = 'auto' | 'peak' | 'normal' | 'low';

export const getDensityLevel = (percent: number): DensityLevel => {
  if (percent >= 75) return 'high';
  if (percent >= 45) return 'medium';
  return 'low';
};

export const getDensityColor = (level: DensityLevel) => {
  switch (level) {
    case 'high':
      return {
        badgeBg: 'bg-rose-500/20',
        badgeText: 'text-rose-400',
        badgeBorder: 'border-rose-500/30',
        dotColor: 'bg-rose-400',
        barColor: 'from-rose-500 to-amber-500',
        hex: '#f43f5e',
        label: 'High Density',
        textColor: 'text-rose-400',
        ringColor: 'stroke-rose-500',
      };
    case 'medium':
      return {
        badgeBg: 'bg-amber-500/20',
        badgeText: 'text-amber-400',
        badgeBorder: 'border-amber-500/30',
        dotColor: 'bg-amber-400',
        barColor: 'from-amber-500 to-teal-500',
        hex: '#f59e0b',
        label: 'Medium Density',
        textColor: 'text-amber-400',
        ringColor: 'stroke-amber-500',
      };
    case 'low':
      return {
        badgeBg: 'bg-emerald-500/20',
        badgeText: 'text-emerald-400',
        badgeBorder: 'border-emerald-500/30',
        dotColor: 'bg-emerald-400',
        barColor: 'from-emerald-500 to-teal-400',
        hex: '#10b981',
        label: 'Low Density',
        textColor: 'text-emerald-400',
        ringColor: 'stroke-emerald-500',
      };
  }
};

interface BuildingBaseConfig {
  name: string;
  baseOccupancy: number;
  maxCapacity: number;
  fluctuationFreq: number;
  fluctuationAmp: number;
  peakHour: string;
  activeSessions: number;
  baseFlow: number;
  zones: { name: string; capacity: number; weight: number }[];
}

const BUILDING_CONFIGS: Record<string, BuildingBaseConfig> = {
  rotunda: {
    name: 'Central Octagonal Rotunda & Atrium',
    baseOccupancy: 530,
    maxCapacity: 680,
    fluctuationFreq: 0.8,
    fluctuationAmp: 16,
    peakHour: '10:30 AM - 1:00 PM',
    activeSessions: 8,
    baseFlow: 38,
    zones: [
      { name: 'Ground Reception & Atrium', capacity: 220, weight: 0.35 },
      { name: 'Cascading Staircase Concourse', capacity: 160, weight: 0.25 },
      { name: '1st Fl Administrative Gallery', capacity: 180, weight: 0.25 },
      { name: 'Skylight Dome Mezzanine', capacity: 120, weight: 0.15 },
    ],
  },
  wing_sw: {
    name: 'South-West Radial Wing (Front-Left)',
    baseOccupancy: 615,
    maxCapacity: 750,
    fluctuationFreq: 0.9,
    fluctuationAmp: 22,
    peakHour: '11:00 AM - 3:30 PM',
    activeSessions: 14,
    baseFlow: 45,
    zones: [
      { name: 'Ground ECE Simulation Labs', capacity: 250, weight: 0.35 },
      { name: '1st Floor Tiered Classrooms', capacity: 280, weight: 0.38 },
      { name: '2nd Floor Seminar Suites', capacity: 220, weight: 0.27 },
    ],
  },
  wing_se: {
    name: 'South-East Radial Wing (Front-Right)',
    baseOccupancy: 505,
    maxCapacity: 750,
    fluctuationFreq: 0.7,
    fluctuationAmp: 18,
    peakHour: '09:30 AM - 1:30 PM',
    activeSessions: 12,
    baseFlow: 36,
    zones: [
      { name: 'Electrical Engineering Labs', capacity: 260, weight: 0.36 },
      { name: 'Core Lecture Theatres (1-6)', capacity: 300, weight: 0.4 },
      { name: 'Departmental Faculty Suites', capacity: 190, weight: 0.24 },
    ],
  },
  wing_nw: {
    name: 'North-West Radial Wing (Rear-Left)',
    baseOccupancy: 420,
    maxCapacity: 620,
    fluctuationFreq: 1.1,
    fluctuationAmp: 15,
    peakHour: '12:00 PM - 4:00 PM',
    activeSessions: 10,
    baseFlow: 29,
    zones: [
      { name: 'High-Perf Computing Center', capacity: 210, weight: 0.35 },
      { name: 'Digital Library & Reading Hub', capacity: 230, weight: 0.38 },
      { name: 'PG AI Research Laboratories', capacity: 180, weight: 0.27 },
    ],
  },
  wing_ne: {
    name: 'North-East Radial Wing (Rear-Right)',
    baseOccupancy: 210,
    maxCapacity: 620,
    fluctuationFreq: 0.6,
    fluctuationAmp: 12,
    peakHour: '02:00 PM - 5:00 PM',
    activeSessions: 6,
    baseFlow: 18,
    zones: [
      { name: 'CAD/CAM Simulation Studio', capacity: 200, weight: 0.33 },
      { name: 'Civil Material Testing Labs', capacity: 220, weight: 0.35 },
      { name: 'Drafting Halls & Classrooms', capacity: 200, weight: 0.32 },
    ],
  },
  workshop_north: {
    name: 'Mechanical Workshop & Steel Truss Pavilion',
    baseOccupancy: 135,
    maxCapacity: 320,
    fluctuationFreq: 0.5,
    fluctuationAmp: 10,
    peakHour: '10:00 AM - 1:00 PM',
    activeSessions: 4,
    baseFlow: 14,
    zones: [
      { name: 'Machine Tool & Lathe Bays', capacity: 110, weight: 0.35 },
      { name: 'Welding & Foundry Yard', capacity: 100, weight: 0.32 },
      { name: 'Automotive & Assembly Bay', capacity: 110, weight: 0.33 },
    ],
  },
  annex_east: {
    name: 'Eastern Perimeter Linear Block',
    baseOccupancy: 310,
    maxCapacity: 480,
    fluctuationFreq: 0.85,
    fluctuationAmp: 14,
    peakHour: '12:30 PM - 2:30 PM',
    activeSessions: 8,
    baseFlow: 26,
    zones: [
      { name: 'Basic Sciences Classrooms', capacity: 200, weight: 0.42 },
      { name: 'Central Dining Concourse', capacity: 160, weight: 0.33 },
      { name: 'Student Activity Chambers', capacity: 120, weight: 0.25 },
    ],
  },
  solar_plant: {
    name: '1.2 MWp Rooftop Solar PV Microgrid',
    baseOccupancy: 6,
    maxCapacity: 25,
    fluctuationFreq: 0.3,
    fluctuationAmp: 2,
    peakHour: '11:00 AM - 1:00 PM',
    activeSessions: 1,
    baseFlow: 2,
    zones: [
      { name: 'Central SCADA Control Room', capacity: 10, weight: 0.4 },
      { name: 'Inverter & Battery Substation', capacity: 8, weight: 0.35 },
      { name: 'Rooftop Inspection Walkways', capacity: 7, weight: 0.25 },
    ],
  },
  forecourt_entrance: {
    name: 'Grand Entrance Promenade & Driveway Loop',
    baseOccupancy: 275,
    maxCapacity: 450,
    fluctuationFreq: 1.2,
    fluctuationAmp: 25,
    peakHour: '08:45 AM - 9:45 AM',
    activeSessions: 0,
    baseFlow: 54,
    zones: [
      { name: '18-Tier Cascading Steps Flight', capacity: 160, weight: 0.38 },
      { name: 'Curved Driveway Drop-off Loop', capacity: 140, weight: 0.32 },
      { name: 'Terracotta Balustrade Terraces', capacity: 150, weight: 0.3 },
    ],
  },
  parking_bike_west: {
    name: 'Student Two-Wheeler Parking (West Bay)',
    baseOccupancy: 98,
    maxCapacity: 120,
    fluctuationFreq: 0.75,
    fluctuationAmp: 5,
    peakHour: '09:00 AM - 10:15 AM',
    activeSessions: 0,
    baseFlow: 16,
    zones: [
      { name: 'Motorcycle & Scooter Stalls', capacity: 75, weight: 0.62 },
      { name: 'Bicycle Hoops Section', capacity: 30, weight: 0.25 },
      { name: 'EV Two-Wheeler Charging Slots', capacity: 15, weight: 0.13 },
    ],
  },
  parking_bike_east: {
    name: 'Student Two-Wheeler Parking (East Bay)',
    baseOccupancy: 76,
    maxCapacity: 120,
    fluctuationFreq: 0.65,
    fluctuationAmp: 6,
    peakHour: '09:15 AM - 10:30 AM',
    activeSessions: 0,
    baseFlow: 12,
    zones: [
      { name: 'Motorcycle & Scooter Stalls', capacity: 75, weight: 0.62 },
      { name: 'Bicycle Hoops Section', capacity: 30, weight: 0.25 },
      { name: 'Faculty Priority Two-Wheeler Bays', capacity: 15, weight: 0.13 },
    ],
  },
};

export const getBuildingOccupancy = (
  buildingId: string,
  tick: number,
  scenario: DensityScenario = 'auto'
): BuildingOccupancyData => {
  const config = BUILDING_CONFIGS[buildingId] || {
    name: 'Campus Facility',
    baseOccupancy: 150,
    maxCapacity: 300,
    fluctuationFreq: 0.8,
    fluctuationAmp: 10,
    peakHour: '11:00 AM - 1:00 PM',
    activeSessions: 4,
    baseFlow: 15,
    zones: [
      { name: 'Main Hall', capacity: 180, weight: 0.6 },
      { name: 'Ancillary Area', capacity: 120, weight: 0.4 },
    ],
  };

  let scenarioMult = 1.0;
  if (scenario === 'peak') scenarioMult = 1.25;
  if (scenario === 'low') scenarioMult = 0.55;

  // Wave calculation for dynamic real-time variation
  const sinValue = Math.sin(tick * config.fluctuationFreq);
  const cosValue = Math.cos(tick * 0.45 + config.fluctuationFreq);
  const delta = Math.round(sinValue * config.fluctuationAmp + cosValue * 4);

  const rawOccupancy = Math.round(config.baseOccupancy * scenarioMult + delta);
  const currentOccupancy = Math.max(2, Math.min(config.maxCapacity, rawOccupancy));
  const occupancyPercent = Math.min(100, Math.max(1, Math.round((currentOccupancy / config.maxCapacity) * 100)));
  const densityLevel = getDensityLevel(occupancyPercent);

  // Trend detection from derivative
  const trend: 'rising' | 'steady' | 'falling' =
    cosValue > 0.35 ? 'rising' : cosValue < -0.35 ? 'falling' : 'steady';

  let statusText = 'Normal Traffic';
  if (densityLevel === 'high') {
    statusText = occupancyPercent > 88 ? 'Critical Capacity' : 'High Density Flow';
  } else if (densityLevel === 'low') {
    statusText = 'Light Occupancy';
  } else {
    statusText = 'Moderate Utilization';
  }

  // Zone distribution
  const zones: ZoneOccupancy[] = config.zones.map((z) => {
    const zoneRaw = Math.round(currentOccupancy * z.weight);
    const zOcc = Math.max(1, Math.min(z.capacity, zoneRaw));
    const zPct = Math.min(100, Math.round((zOcc / z.capacity) * 100));
    return {
      name: z.name,
      occupancy: zOcc,
      capacity: z.capacity,
      percent: zPct,
      densityLevel: getDensityLevel(zPct),
    };
  });

  const flowRatePerMin = Math.max(
    1,
    Math.round(config.baseFlow * scenarioMult + Math.sin(tick * 1.3) * 6)
  );

  return {
    buildingId,
    name: config.name,
    currentOccupancy,
    maxOccupancy: config.maxCapacity,
    occupancyPercent,
    densityLevel,
    trend,
    statusText,
    activeLecturesOrSessions: Math.max(1, Math.round(config.activeSessions * scenarioMult)),
    flowRatePerMin,
    peakHour: config.peakHour,
    zones,
  };
};

export const getAllBuildingsOccupancy = (
  tick: number,
  scenario: DensityScenario = 'auto'
): Record<string, BuildingOccupancyData> => {
  const result: Record<string, BuildingOccupancyData> = {};
  Object.keys(BUILDING_CONFIGS).forEach((bId) => {
    result[bId] = getBuildingOccupancy(bId, tick, scenario);
  });
  return result;
};

export const getCampusTotalOccupancy = (
  tick: number,
  scenario: DensityScenario = 'auto'
) => {
  const all = getAllBuildingsOccupancy(tick, scenario);
  let totalOccupancy = 0;
  let totalCapacity = 0;

  Object.values(all).forEach((b) => {
    totalOccupancy += b.currentOccupancy;
    totalCapacity += b.maxOccupancy;
  });

  const percent = Math.round((totalOccupancy / totalCapacity) * 100);
  const densityLevel = getDensityLevel(percent);

  return {
    totalOccupancy,
    totalCapacity,
    percent,
    densityLevel,
  };
};

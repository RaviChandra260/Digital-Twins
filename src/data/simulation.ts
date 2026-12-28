import { useEffect, useMemo, useState } from 'react';
import type { LightingMode, WeatherEffect, BuildingTelemetry, PathwayFlowData, CampusAlert } from '../types/campus';

export type Scenario = 'normal' | 'peak' | 'eco';
export function simulate(lightingMode: LightingMode, weatherEffect: WeatherEffect, scenario: Scenario, tick: number) {
    let solarMultiplier = 1.0;
    let baseTemp = 30.5;
    let baseGridLoad = 415;
    let baseHumidity = 54;

    if (lightingMode === 'goldenHour') {
      solarMultiplier = 0.28;
      baseTemp = 26.8;
      baseGridLoad = 385;
    } else if (lightingMode === 'duskNight') {
      solarMultiplier = 0.0;
      baseTemp = 23.2;
      baseGridLoad = 295;
    }

    if (weatherEffect === 'rain') {
      solarMultiplier *= 0.52;
      baseTemp -= 3.2;
      baseHumidity = 88;
    } else if (weatherEffect === 'fog') {
      solarMultiplier *= 0.65;
      baseTemp -= 1.6;
      baseHumidity = 93;
    }

    const scenarioOccupancyMult = scenario === 'peak' ? 1.25 : scenario === 'eco' ? 0.85 : 1.0;
    const scenarioLoadMult = scenario === 'peak' ? 1.2 : scenario === 'eco' ? 0.82 : 1.0;

    const jitterA = Math.sin(tick * 0.7) * 2.8;
    const jitterB = Math.cos(tick * 0.9) * 1.5;
    const jitterC = Math.sin(tick * 1.3) * 0.4;

    const batterySoC = Math.min(
      100,
      Math.max(15, Math.round(88.5 - (lightingMode === 'duskNight' ? (tick % 20) * 0.3 : -jitterC)))
    );

    const campusTemp = Math.round((baseTemp + jitterC) * 10) / 10;
    const campusHumidity = Math.min(99, Math.round(baseHumidity + Math.cos(tick * 0.5) * 3));
    const baseAqi = weatherEffect === 'rain' ? 16 : weatherEffect === 'fog' ? 28 : 34;
    const aqi = Math.round(baseAqi + Math.abs(Math.sin(tick * 0.2) * 4));

    // Synthetic site readings
    const buildingTelemetryMap: Record<string, BuildingTelemetry> = {
      rotunda: {
        buildingId: 'rotunda',
        occupancy: Math.round(520 * scenarioOccupancyMult + Math.sin(tick * 1.1) * 8),
        maxOccupancy: 680,
        solarGenerationKw: Math.max(0, Math.round((solarMultiplier * (64.5 + jitterC)) * 10) / 10),
        powerDrawKw: Math.round((72 * scenarioLoadMult + jitterB * 0.2) * 10) / 10,
        tempCelsius: Math.round((campusTemp - 1.2) * 10) / 10,
        humidityPercent: campusHumidity,
        co2Ppm: 465 + Math.round(Math.sin(tick) * 15),
        status: 'optimal',
      },
      wing_sw: {
        buildingId: 'wing_sw',
        occupancy: Math.round(610 * scenarioOccupancyMult + Math.cos(tick * 0.8) * 12),
        maxOccupancy: 750,
        solarGenerationKw: Math.max(
          0,
          Math.round((solarMultiplier * (78.2 + jitterC * 0.5)) * 10) / 10
        ),
        powerDrawKw: Math.round((68 * scenarioLoadMult + jitterA * 0.1) * 10) / 10,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity - 2,
        co2Ppm: 485 + Math.round(Math.cos(tick) * 20),
        status: scenario === 'peak' ? 'peak' : 'normal',
      },
      wing_se: {
        buildingId: 'wing_se',
        occupancy: Math.round(580 * scenarioOccupancyMult + Math.sin(tick * 0.6) * 10),
        maxOccupancy: 750,
        solarGenerationKw: Math.max(
          0,
          Math.round((solarMultiplier * (81.5 + jitterB * 0.4)) * 10) / 10
        ),
        powerDrawKw: Math.round((74 * scenarioLoadMult + jitterB * 0.15) * 10) / 10,
        tempCelsius: Math.round((campusTemp + 0.3) * 10) / 10,
        humidityPercent: campusHumidity - 1,
        co2Ppm: 470 + Math.round(Math.sin(tick * 0.8) * 14),
        status: 'normal',
      },
      wing_nw: {
        buildingId: 'wing_nw',
        occupancy: Math.round(440 * scenarioOccupancyMult + Math.cos(tick * 0.9) * 8),
        maxOccupancy: 620,
        solarGenerationKw: Math.max(
          0,
          Math.round((solarMultiplier * (74.0 + jitterC * 0.3)) * 10) / 10
        ),
        powerDrawKw: Math.round((82 * scenarioLoadMult + jitterA * 0.2) * 10) / 10,
        tempCelsius: Math.round((campusTemp - 1.5) * 10) / 10,
        humidityPercent: campusHumidity - 4,
        co2Ppm: 435 + Math.round(Math.sin(tick * 0.5) * 10),
        status: 'optimal',
      },
      wing_ne: {
        buildingId: 'wing_ne',
        occupancy: Math.round(410 * scenarioOccupancyMult + Math.sin(tick * 0.4) * 6),
        maxOccupancy: 620,
        solarGenerationKw: Math.max(
          0,
          Math.round((solarMultiplier * (76.8 + jitterB * 0.3)) * 10) / 10
        ),
        powerDrawKw: Math.round(64 * scenarioLoadMult * 10) / 10,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 450 + Math.round(Math.cos(tick * 0.6) * 12),
        status: 'normal',
      },
      workshop_north: {
        buildingId: 'workshop_north',
        occupancy: Math.round(180 * scenarioOccupancyMult + Math.cos(tick * 0.5) * 5),
        maxOccupancy: 320,
        solarGenerationKw: 0,
        powerDrawKw: Math.round((58 * scenarioLoadMult + jitterA * 0.25) * 10) / 10,
        tempCelsius: Math.round((campusTemp + 0.8) * 10) / 10,
        humidityPercent: campusHumidity + 2,
        co2Ppm: 410,
        status: 'normal',
      },
      annex_east: {
        buildingId: 'annex_east',
        occupancy: Math.round(310 * scenarioOccupancyMult + Math.sin(tick * 0.7) * 7),
        maxOccupancy: 480,
        solarGenerationKw: Math.max(0, Math.round(42.0 * solarMultiplier * 10) / 10),
        powerDrawKw: Math.round(46 * scenarioLoadMult * 10) / 10,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 440,
        status: 'normal',
      },
      parking_bike_west: {
        buildingId: 'parking_bike_west',
        occupancy: Math.round(94 + Math.sin(tick * 0.7) * 8),
        maxOccupancy: 120,
        solarGenerationKw: 0,
        powerDrawKw: 1.8,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 410,
        status: 'optimal',
      },
      parking_bike_east: {
        buildingId: 'parking_bike_east',
        occupancy: Math.round(86 + Math.cos(tick * 0.5) * 6),
        maxOccupancy: 120,
        solarGenerationKw: 0,
        powerDrawKw: 1.8,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 410,
        status: 'optimal',
      },
      solar_plant: {
        buildingId: 'solar_plant',
        occupancy: 6,
        maxOccupancy: 25,
        solarGenerationKw: 0,
        powerDrawKw: 4.5,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 405,
        status: 'optimal',
      },
      forecourt_entrance: {
        buildingId: 'forecourt_entrance',
        occupancy: Math.round(260 + Math.sin(tick * 0.9) * 20),
        maxOccupancy: 450,
        solarGenerationKw: 0,
        powerDrawKw: 6.2,
        tempCelsius: campusTemp,
        humidityPercent: campusHumidity,
        co2Ppm: 415,
        status: 'optimal',
      },
    };

    // The solar plant is the combined rooftop meter. Count its output only once.
    const sites=Object.values(buildingTelemetryMap);
    const totalCapacity=sites.reduce((n,b)=>n+b.maxOccupancy,0);
    const totalOccupancy=sites.reduce((n,b)=>n+b.occupancy,0);
    const totalSolarKw=+sites.reduce((n,b)=>n+b.solarGenerationKw,0).toFixed(1);
    buildingTelemetryMap.solar_plant.solarGenerationKw=totalSolarKw;
    const dailyFactor=baseGridLoad / 415;
    for(const b of sites)b.powerDrawKw=+(b.powerDrawKw*dailyFactor).toFixed(1);
    const totalPowerDrawKw=+sites.reduce((n,b)=>n+b.powerDrawKw,0).toFixed(1);
    const netGridExportKw=+(totalSolarKw-totalPowerDrawKw).toFixed(1);

    const pathways: PathwayFlowData[] = [
      {
        routeId: 'sw_wing_radial',
        name: 'South-West Radial Avenue (SW ↔ Rotunda)',
        flowRatePerMin: Math.round(28 + Math.sin(tick * 0.5) * 4),
        densityPercent: Math.round(48 + Math.sin(tick * 0.3) * 8),
        congestionLevel: 'free',
      },
      {
        routeId: 'se_wing_radial',
        name: 'South-East Radial Avenue (SE ↔ Rotunda)',
        flowRatePerMin: Math.round(24 + Math.cos(tick * 0.4) * 3),
        densityPercent: Math.round(42 + Math.cos(tick * 0.5) * 6),
        congestionLevel: 'free',
      },
      {
        routeId: 'sw_nw_west_quad',
        name: 'West Quad Promenade (SW ↔ NW)',
        flowRatePerMin: Math.round(18 + Math.sin(tick * 0.6) * 3),
        densityPercent: Math.round(38 + Math.cos(tick * 0.7) * 5),
        congestionLevel: 'free',
      },
      {
        routeId: 'se_ne_east_quad',
        name: 'East Quad Promenade (SE ↔ NE)',
        flowRatePerMin: Math.round(15 + Math.cos(tick * 0.8) * 2),
        densityPercent: Math.round(35 + Math.sin(tick * 0.6) * 4),
        congestionLevel: 'free',
      },
      {
        routeId: 'nw_ne_north',
        name: 'North Workshop & Academic Crossway',
        flowRatePerMin: Math.round(9 + Math.sin(tick * 0.7) * 2),
        densityPercent: Math.round(20 + Math.cos(tick * 0.4) * 3),
        congestionLevel: 'free',
      },
      {
        routeId: 'east_annex_spur',
        name: 'East Annex & Administrative Spur',
        flowRatePerMin: Math.round(7 + Math.cos(tick * 0.5) * 2),
        densityPercent: Math.round(16 + Math.sin(tick * 0.3) * 2),
        congestionLevel: 'free',
      },
      {
        routeId: 'gate_corridors',
        name: 'Campus Main Gates to Wing Portals',
        flowRatePerMin: Math.round(24 + Math.sin(tick * 0.7) * 4),
        densityPercent: Math.round(44 + Math.cos(tick * 0.5) * 6),
        congestionLevel: 'free',
      },
    ];

    const alerts: CampusAlert[] = [
      {
        id: 'alt_1',
        timestamp: 'Just now',
        type: 'info',
        system: 'Solar PV Array',
        message: `Campus solar generation is ${totalSolarKw} kW in this scenario.`,
        buildingId: 'wing_sw',
      },
      {
        id: 'alt_2',
        timestamp: '1 min ago',
        type: 'success',
        system: 'BMS Natural Ventilation',
        message: 'Rotunda stack-effect thermal chimney operating at 2.4 m/s convective draw.',
        buildingId: 'rotunda',
      },
      {
        id: 'alt_3',
        timestamp: '3 mins ago',
        type: 'info',
        system: 'Pedestrian Flow',
        message: 'Continuous inter-wing pedestrian pathways flowing smoothly across all 4 quad sectors.',
      },
      {
        id: 'alt_4',
        timestamp: '8 mins ago',
        type: 'success',
        system: 'Microgrid Battery',
        message: `Battery charge is ${batterySoC}%.`,
      },
      {
        id: 'alt_5',
        timestamp: '14 mins ago',
        type: 'warning',
        system: 'HVAC Optimization',
        message: `South-West wing occupancy is ${buildingTelemetryMap.wing_sw.occupancy} people. Review airflow and room allocations.`,
        buildingId: 'wing_sw',
      },
    ];

    return {
      totalSolarKw,
      totalPowerDrawKw,
      netGridExportKw,
      batterySoC,
      totalOccupancy, totalCapacity, tick,
      campusTemp,
      campusHumidity,
      aqi,
      buildingTelemetryMap,
      pathways,
      alerts,
    };
}

const start = Date.now();
const currentTick = () => 24 + Math.floor((Date.now() - start) / 2500);
export function useSimulation(light: LightingMode, weather: WeatherEffect, scenario: Scenario, paused=false) {
  const [tick, setTick] = useState(currentTick);
  useEffect(() => {
    if(paused)return;
    const id = setInterval(() => { if (!document.hidden) setTick(currentTick()); }, 2500);
    return () => clearInterval(id);
  }, [paused]);
  return useMemo(() => simulate(light, weather, scenario, tick), [light, weather, scenario, tick]);
}

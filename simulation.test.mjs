import {test} from 'node:test';
import assert from 'node:assert/strict';
import {simulate} from './src/data/simulation.ts';
import {CAMPUS_BUILDINGS} from './src/data/campusData.ts';

test('Campus scenarios include all buildings and valid alert targets', () => {
  for (const light of ['daylight','goldenHour','duskNight']) {
    for (const weather of ['clear','rain','fog']) {
      for (const scenario of ['normal','eco','peak']) {
        for (let tick=0; tick<30; tick++) {
          const t = simulate(light,weather,scenario,tick);
          assert.ok(t.totalPowerDrawKw > 0 && t.totalOccupancy >= 0);
          assert.ok(Math.abs(t.netGridExportKw - (t.totalSolarKw - t.totalPowerDrawKw)) < 0.06);
          const sites=Object.values(t.buildingTelemetryMap);
          assert.equal(t.totalOccupancy,sites.reduce((n,b)=>n+b.occupancy,0));
          assert.equal(t.totalCapacity,sites.reduce((n,b)=>n+b.maxOccupancy,0));
          assert.ok(Math.abs(t.totalPowerDrawKw-sites.reduce((n,b)=>n+b.powerDrawKw,0))<0.01);
          assert.ok(Math.abs(t.totalSolarKw-sites.reduce((n,b)=>n+(b.buildingId==='solar_plant'?0:b.solarGenerationKw),0))<0.01);
          for (const {id} of CAMPUS_BUILDINGS) {
            const b = t.buildingTelemetryMap[id];
            assert.equal(b?.buildingId, id);
            assert.ok(b.occupancy >= 0);
            if (light === 'duskNight') assert.equal(b.solarGenerationKw,0);
          }
          for (const a of t.alerts) if (a.buildingId) assert.ok(t.buildingTelemetryMap[a.buildingId]);
        }
      }
    }
  }
});

test('Weather and scenario affect generation and demand', () => {
  const normal = simulate('daylight','clear','normal',0);
  assert.ok(simulate('daylight','rain','normal',0).totalSolarKw < normal.totalSolarKw);
  assert.ok(simulate('daylight','clear','peak',0).totalPowerDrawKw > normal.totalPowerDrawKw);
  assert.ok(simulate('daylight','clear','eco',0).totalPowerDrawKw < normal.totalPowerDrawKw);
});

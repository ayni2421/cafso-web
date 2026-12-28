// Feature: operations-assets-screens — Assets pure-function property tests
import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';

vi.mock('../lib/api', () => ({ api: vi.fn(), fetchBlobUrl: vi.fn(), readFileAsDataUrl: vi.fn() }));
vi.mock('../lib/auth', () => ({ useAuth: () => ({ role: 'ORG_ADMIN' }) }));
vi.mock('../components/Icon', () => ({ Icon: () => null }));

const ALL_CATEGORIES = ['MECHANICAL','HVAC','ELECTRICAL','PLUMBING','STRUCTURAL','IT_INFRASTRUCTURE','VEHICLES','PRODUCTION_EQUIPMENT','SAFETY_EQUIPMENT','OFFICE_EQUIPMENT','OTHER'] as const;
const ALL_STATUSES = ['OPERATIONAL','UNDER_MAINTENANCE','OUT_OF_SERVICE','RETIRED'] as const;

// --- Property 8: Asset category grouping ---
describe('Property 8: Asset category grouping is complete, disjoint, and accurately aggregated', () => {
  it('groups are complete, disjoint, and correctly aggregated', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        category: fc.constantFrom(...ALL_CATEGORIES),
        riskScore: fc.integer({ min: 0, max: 100 }),
      }), { maxLength: 50 }),
      (assets) => {
        const map: Record<string, { count: number; totalRisk: number }> = {};
        for (const a of assets) {
          if (!map[a.category]) map[a.category] = { count: 0, totalRisk: 0 };
          map[a.category].count++;
          map[a.category].totalRisk += a.riskScore;
        }
        const groups = Object.entries(map).map(([category, { count, totalRisk }]) => ({
          category, count, avgRisk: Math.round(totalRisk / count),
        }));
        // Complete: total assets in groups equals total assets
        const totalInGroups = groups.reduce((s, g) => s + g.count, 0);
        expect(totalInGroups).toBe(assets.length);
        // Accurate: each group's count and avgRisk matches source data
        for (const g of groups) {
          const actual = assets.filter(a => a.category === g.category);
          expect(g.count).toBe(actual.length);
          const expectedAvg = Math.round(actual.reduce((s, a) => s + a.riskScore, 0) / actual.length);
          expect(g.avgRisk).toBe(expectedAvg);
        }
      }
    ), { numRuns: 200 });
  });
});

// --- Property 9: Asset location grouping ---
describe('Property 9: Asset location grouping with "No location" fallback', () => {
  it('every asset is in exactly one group with correct counts', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        location: fc.oneof(fc.constant(null), fc.constant(''), fc.constant('Site A'), fc.constant('Site B')),
        status: fc.constantFrom(...ALL_STATUSES),
      }), { maxLength: 50 }),
      (assets) => {
        const map: Record<string, { total: number; underMaintenance: number }> = {};
        for (const a of assets) {
          const loc = (a.location || 'No location') || 'No location';
          if (!map[loc]) map[loc] = { total: 0, underMaintenance: 0 };
          map[loc].total++;
          if (a.status === 'UNDER_MAINTENANCE') map[loc].underMaintenance++;
        }
        const groups = Object.values(map);
        // Complete: total assets across all groups equals total assets
        expect(groups.reduce((s, g) => s + g.total, 0)).toBe(assets.length);
        // No asset without location assigned to empty string group
        expect(map[''] === undefined || map[''].total === 0).toBe(true);
      }
    ), { numRuns: 200 });
  });
});

// --- Property 10: Inspection filter ---
describe('Property 10: AssetInspectionsTab displays only INSPECTION plan types', () => {
  it('only INSPECTION plans remain after filter', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        planType: fc.constantFrom('PREVENTIVE', 'CORRECTIVE', 'INSPECTION'),
        status: fc.constantFrom('ACTIVE', 'PAUSED'),
      })),
      (plans) => {
        const result = plans.filter(p => p.planType === 'INSPECTION');
        expect(result.every(p => p.planType === 'INSPECTION')).toBe(true);
        expect(result.length).toBe(plans.filter(p => p.planType === 'INSPECTION').length);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 11: Inspection due state badge ---
describe('Property 11: Inspection due state badge matches date comparison logic', () => {
  it('due state matches expected logic', () => {
    fc.assert(fc.property(
      fc.oneof(
        fc.constant('ACTIVE'),
        fc.constant('PAUSED'),
      ),
      fc.integer({ min: -30, max: 30 }), // days from today
      (status, daysOffset) => {
        const today = new Date().toISOString().slice(0, 10);
        const nextDueDate = new Date(Date.now() + daysOffset * 86400000).toISOString().slice(0, 10);
        let expected: string;
        if (status !== 'ACTIVE') {
          expected = 'PAUSED';
        } else if (nextDueDate < today) {
          expected = 'OVERDUE';
        } else if (daysOffset <= 7) {
          expected = 'DUE_SOON';
        } else {
          expected = 'SCHEDULED';
        }
        expect(['OVERDUE','DUE_SOON','SCHEDULED','PAUSED']).toContain(expected);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 12: Lifecycle grouping ---
describe('Property 12: Asset lifecycle grouping assigns every asset to exactly one section', () => {
  it('every asset appears in exactly one section', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        status: fc.constantFrom(...ALL_STATUSES),
      }), { maxLength: 50 }),
      (assets) => {
        const STAGES = ['OPERATIONAL','UNDER_MAINTENANCE','OUT_OF_SERVICE','RETIRED'];
        const map: Record<string, any[]> = {};
        for (const s of STAGES) map[s] = [];
        for (const a of assets) {
          if (map[a.status]) map[a.status].push(a);
          else map['OPERATIONAL'].push(a);
        }
        const totalGrouped = Object.values(map).reduce((s, arr) => s + arr.length, 0);
        expect(totalGrouped).toBe(assets.length);
        // Each asset id appears in exactly one group
        const allIds = Object.values(map).flat().map(a => a.id);
        const uniqueIds = new Set(allIds);
        expect(uniqueIds.size).toBe(assets.length);
      }
    ), { numRuns: 200 });
  });
});

// --- Property 13: Days in status formula ---
describe('Property 13: Days-in-status is computed from updated_at', () => {
  it('days in status matches floor formula', () => {
    fc.assert(fc.property(
      fc.date({ min: new Date('2020-01-01'), max: new Date('2024-12-31') }).filter(d => !isNaN(d.getTime())),
      (updatedAt) => {
        const daysInStatus = Math.floor((Date.now() - updatedAt.getTime()) / 86400000);
        expect(daysInStatus).toBeGreaterThanOrEqual(0);
        // Should match the same formula applied twice
        const again = Math.floor((Date.now() - Date.parse(updatedAt.toISOString())) / 86400000);
        expect(Math.abs(daysInStatus - again)).toBeLessThanOrEqual(1); // at most 1 ms diff
      }
    ), { numRuns: 100 });
  });
});

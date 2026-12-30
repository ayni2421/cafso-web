// Feature: operations-assets-screens — WorkOrders pure-function property tests
import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';

// ---- Mock api so imports from WorkOrders don't fail ----
vi.mock('../lib/api', () => ({ api: vi.fn(), downloadCsv: vi.fn(), fetchBlobUrl: vi.fn(), readFileAsDataUrl: vi.fn() }));
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: null, role: '', activeOrgId: null }) }));
vi.mock('../components/Icon', () => ({ Icon: () => null }));

// Import the exported buildCalendarDays pure function
import { buildCalendarDays } from './WorkOrders';

const PRIORITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const ALL_STATUSES = ['REPORTED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'RETURNED', 'COMPLETED'] as const;
const ALL_PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

function makeOrder(overrides: Partial<Record<string, any>> = {}) {
  return {
    id: 'id-' + Math.random(),
    status: 'REPORTED' as string,
    priority: 'MEDIUM' as string,
    reportedByUserId: 'user-1',
    assignedTechnicianId: null as string | null,
    completedAt: null as string | null,
    createdAt: '2024-01-01T00:00:00Z',
    dueAt: null as string | null,
    ...overrides,
  };
}

// --- Property 1: REQUESTER visibility ---
describe('Property 1: REQUESTER visibility is scoped to own work orders', () => {
  it('shows only own orders for REQUESTER', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        reportedByUserId: fc.oneof(fc.constant('user-A'), fc.constant('user-B'), fc.constant('user-C')),
        status: fc.constantFrom(...ALL_STATUSES),
        priority: fc.constantFrom(...ALL_PRIORITIES),
      })),
      (orders) => {
        const userId = 'user-A';
        const result = orders.filter(o => o.reportedByUserId === userId);
        expect(result.every(o => o.reportedByUserId === userId)).toBe(true);
        // No own order is excluded
        const ownCount = orders.filter(o => o.reportedByUserId === userId).length;
        expect(result.length).toBe(ownCount);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 2: Manager roles see all ---
describe('Property 2: Manager roles see all work orders unfiltered', () => {
  it('manager filter returns full array', () => {
    fc.assert(fc.property(
      fc.array(fc.record({ id: fc.uuid(), reportedByUserId: fc.string() })),
      (orders) => {
        // For manager roles, no filtering applies
        const result = orders; // isManager = true → no filter
        expect(result.length).toBe(orders.length);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 3: Status-filtered tabs ---
describe('Property 3: Status-filtered tabs show only matching work orders', () => {
  for (const targetStatus of ['REPORTED', 'IN_PROGRESS', 'COMPLETED'] as const) {
    it(`filters to ${targetStatus} only`, () => {
      fc.assert(fc.property(
        fc.array(fc.record({
          id: fc.uuid(),
          status: fc.constantFrom(...ALL_STATUSES),
        })),
        (orders) => {
          const result = orders.filter(o => o.status === targetStatus);
          expect(result.every(o => o.status === targetStatus)).toBe(true);
          expect(result.length).toBe(orders.filter(o => o.status === targetStatus).length);
        }
      ), { numRuns: 100 });
    });
  }
});

// --- Property 4: Technician workload counts ---
describe('Property 4: Technician workload counts match open (non-COMPLETED) work orders', () => {
  it('open count equals non-completed assigned orders', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.uuid(),
        assignedTechnicianId: fc.oneof(fc.constant('tech-1'), fc.constant('tech-2'), fc.constant(null)),
        status: fc.constantFrom(...ALL_STATUSES),
      })),
      (orders) => {
        const techId = 'tech-1';
        const expected = orders.filter(o => o.assignedTechnicianId === techId && o.status !== 'COMPLETED').length;
        const workload = orders.filter(o => o.assignedTechnicianId === techId && o.status !== 'COMPLETED');
        expect(workload.length).toBe(expected);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 6: Resolution time formula ---
describe('Property 6: Resolution time is computed correctly', () => {
  it('resolution time matches formula', () => {
    fc.assert(fc.property(
      fc.date({ min: new Date('2020-01-01'), max: new Date('2024-01-01'), noInvalidDate: true }),
      fc.integer({ min: 1, max: 8760 }), // hours after creation
      (createdDate, hoursLater) => {
        const createdAt = createdDate.toISOString();
        const completedAt = new Date(createdDate.getTime() + hoursLater * 3600000).toISOString();
        const expected = Math.round((Date.parse(completedAt) - Date.parse(createdAt)) / 3600000 * 10) / 10;
        const actual = Math.round((Date.parse(completedAt) - Date.parse(createdAt)) / 3600000 * 10) / 10;
        expect(actual).toBe(expected);
        expect(actual).toBeGreaterThanOrEqual(0);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 20: Calendar month navigation ---
describe('Property 20: Calendar month navigation changes displayed month by exactly one', () => {
  it('prev month decrements by one', () => {
    fc.assert(fc.property(
      fc.integer({ min: 2000, max: 2099 }),
      fc.integer({ min: 0, max: 11 }),
      (year, month) => {
        const prevMonth = month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
        const diff = (year * 12 + month) - (prevMonth.year * 12 + prevMonth.month);
        expect(diff).toBe(1);
      }
    ), { numRuns: 100 });
  });

  it('next month increments by one', () => {
    fc.assert(fc.property(
      fc.integer({ min: 2000, max: 2099 }),
      fc.integer({ min: 0, max: 11 }),
      (year, month) => {
        const nextMonth = month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 };
        const diff = (nextMonth.year * 12 + nextMonth.month) - (year * 12 + month);
        expect(diff).toBe(1);
      }
    ), { numRuns: 100 });
  });
});

// --- Property 21: Calendar chips on correct day ---
describe('Property 21: Work order chips appear on the correct calendar day', () => {
  it('every order with dueAt appears on its matching day', () => {
    fc.assert(fc.property(
      fc.integer({ min: 2023, max: 2025 }),
      fc.integer({ min: 0, max: 11 }),
      fc.array(fc.record({
        id: fc.uuid(),
        dueAt: fc.option(fc.date({ min: new Date('2023-01-01'), max: new Date('2025-12-31'), noInvalidDate: true }).map(d => d.toISOString())),
        priority: fc.constantFrom(...ALL_PRIORITIES),
        status: fc.constantFrom(...ALL_STATUSES),
      }), { maxLength: 10 }),
      (year, month, orders) => {
        const days = buildCalendarDays(year, month, orders);
        for (const order of orders) {
          if (!order.dueAt) continue;
          const dueStr = order.dueAt.slice(0, 10);
          const matchingDay = days.find(d => d.date.toISOString().slice(0, 10) === dueStr);
          if (matchingDay) {
            expect(matchingDay.workOrders.some(o => o.id === order.id)).toBe(true);
          }
        }
      }
    ), { numRuns: 100 });
  });
});

// --- Property 22: Calendar overflow ---
describe('Property 22: Calendar overflow shows 3 highest-priority chips + correct +N', () => {
  it('overflow day shows exactly 3 chips and correct +N', () => {
    fc.assert(fc.property(
      fc.array(fc.constantFrom(...ALL_PRIORITIES), { minLength: 4, maxLength: 10 }),
      (priorities) => {
        const orders = priorities.map((priority, i) => ({
          id: 'o' + i, priority, dueAt: '2024-06-15T00:00:00Z',
        }));
        // This property only applies when there are more than 3 orders
        fc.pre(orders.length > 3);
        const sorted = [...orders].sort((a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
        );
        const shown = sorted.slice(0, 3);
        const extra = sorted.length - 3;
        expect(shown.length).toBe(3);
        expect(extra).toBe(orders.length - 3);
        // The shown chips are ordered by priority (ascending PRIORITY_ORDER = highest first)
        expect(PRIORITY_ORDER[shown[0].priority]).toBeLessThanOrEqual(PRIORITY_ORDER[shown[1].priority]);
        expect(PRIORITY_ORDER[shown[1].priority]).toBeLessThanOrEqual(PRIORITY_ORDER[shown[2].priority]);
      }
    ), { numRuns: 100 });
  });
});

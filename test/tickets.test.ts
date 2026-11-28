import { describe, it, beforeEach } from 'node:test';
import { builtinScenarios } from '../src/scenarios/builtin';
import {
  SERVICE_TICKETS,
  getTicketById,
  getTicketByScenarioId,
  getCurrentRank,
  getWorkshopProfile,
  acceptTicket,
  completeTicket,
  calculateTicketScore,
  resetWorkshopProfileForTest,
  WORKSHOP_RANKS,
} from '../src/tickets/tickets';

function assert(cond: unknown, msg = 'Assertion failed'): asserts cond {
  if (!cond) throw new Error(msg);
}

function assertEq<T>(actual: T, expected: T, msg = '') {
  if (actual !== expected) {
    throw new Error(`${msg ? msg + ': ' : ''}expected ${String(expected)}, got ${String(actual)}`);
  }
}

describe('Workshop Service Tickets & Career System', () => {
  beforeEach(() => {
    resetWorkshopProfileForTest();
  });

  it('provides complete ticket catalogue with bilingual metadata and valid scenarios', () => {
    assert(SERVICE_TICKETS.length >= 12, 'Should have rich ticket selection (>= 12 tickets)');
    for (const t of SERVICE_TICKETS) {
      assert(t.id.startsWith('TICK-'), `Valid ticket ID format: ${t.id}`);
      assert(t.scenarioId.length > 0, `Ticket has scenarioId: ${t.id}`);
      assert(t.customer.name.length > 0, `Customer name present: ${t.id}`);
      assert(t.device.model.length > 0, `Device model present: ${t.id}`);
      assert(t.faultReport.title.pl.length > 0, `Polish title present: ${t.id}`);
      assert(t.faultReport.title.en.length > 0, `English title present: ${t.id}`);
      assert(t.faultReport.symptoms.pl.length > 0, `Polish symptoms present: ${t.id}`);
      assert(t.budget > 0, `Budget must be positive: ${t.id}`);
      assert(t.laborPayout > 0, `Payout must be positive: ${t.id}`);
      assert(t.par >= 1, `Par moves must be >= 1: ${t.id}`);
    }

    // Verify presence of high-tier repair categories: laptop, gpu, mobile
    assert(SERVICE_TICKETS.some((t) => t.device.category === 'laptop'), 'Should have laptop tickets');
    assert(SERVICE_TICKETS.some((t) => t.device.category === 'gpu'), 'Should have GPU tickets');
    assert(SERVICE_TICKETS.some((t) => t.device.category === 'mobile'), 'Should have mobile phone tickets');
  });

  it('correctly retrieves tickets by ticket ID and scenario ID', () => {
    const espTicket = getTicketById('TICK-ESP32-101');
    assert(espTicket !== undefined);
    assertEq(espTicket.scenarioId, 'builtin-esp32-ldo-short');

    const macTicket = getTicketById('TICK-MAC-301');
    assert(macTicket !== undefined);
    assertEq(macTicket.scenarioId, 'builtin-laptop-ppbus-short');

    const gpuTicket = getTicketById('TICK-GPU-401');
    assert(gpuTicket !== undefined);
    assertEq(gpuTicket.scenarioId, 'builtin-gpu-vcore-short');

    const phoTicket = getTicketById('TICK-PHO-201');
    assert(phoTicket !== undefined);
    assertEq(phoTicket.scenarioId, 'builtin-phone-recovery');

    const ecuTicket = getTicketByScenarioId('builtin-diesel-ecu');
    assert(ecuTicket !== undefined);
    assertEq(ecuTicket.id, 'TICK-ECU-501');

    const missing = getTicketById('NON-EXISTENT');
    assertEq(missing, undefined);
  });

  it('maps technician reputation to progressive workshop ranks', () => {
    assertEq(getCurrentRank(0).titleEn, WORKSHOP_RANKS[0].titleEn);
    assertEq(getCurrentRank(50).titleEn, WORKSHOP_RANKS[0].titleEn);
    assertEq(getCurrentRank(130).titleEn, WORKSHOP_RANKS[1].titleEn);
    assertEq(getCurrentRank(400).titleEn, WORKSHOP_RANKS[2].titleEn);
    assertEq(getCurrentRank(999).titleEn, WORKSHOP_RANKS[3].titleEn);
  });

  it('calculates performance score, stars and payouts accurately', () => {
    const ticket = getTicketById('TICK-ESP32-101')!;

    // Perfect par run: 2 moves on par 2
    const perfect = calculateTicketScore(ticket, 2, 0);
    assertEq(perfect.stars, 5, 'Exact par moves should yield 5 stars');
    assert(perfect.payout > ticket.laborPayout, '5-star run includes perfect bonus');
    assertEq(perfect.netProfit, perfect.payout);

    // Over par by 1 move: 3 moves on par 2
    const over1 = calculateTicketScore(ticket, 3, 10);
    assertEq(over1.stars, 4, 'Par + 1 move should yield 4 stars');
    assertEq(over1.payout, ticket.laborPayout, 'No perfect bonus on 4 stars');
    assertEq(over1.netProfit, ticket.laborPayout - 10, 'Parts cost deducted from net profit');

    // Many moves: should clamp stars to minimum 1
    const overMany = calculateTicketScore(ticket, 15, 0);
    assertEq(overMany.stars, 1, 'Heavy over-par moves clamp to 1 star');
  });

  it('handles ticket acceptance and workshop career progress tracking', () => {
    const profileBefore = getWorkshopProfile();
    assertEq(profileBefore.activeTicketId, null);

    acceptTicket('TICK-UNO-201');
    const profileActive = getWorkshopProfile();
    assertEq(profileActive.activeTicketId, 'TICK-UNO-201');

    const { record, profile: profileAfter } = completeTicket('TICK-UNO-201', 2, 5);
    assertEq(record.ticketId, 'TICK-UNO-201');
    assertEq(record.scenarioId, 'builtin-arduino-polyfuse');
    assert(record.stars >= 4);
    assertEq(record.partsCost, 5);
    assert(profileAfter.totalFunds > profileBefore.totalFunds);
    assert(profileAfter.reputationScore > profileBefore.reputationScore);
    assertEq(profileAfter.activeTicketId, null, 'Active ticket should clear after completion');
    assert(profileAfter.completedTickets['TICK-UNO-201'] !== undefined);
  });

  it('links every ticket to a valid builtin scenario', async () => {
    const scenarios = new Set((await builtinScenarios()).map((s) => s.id));
    for (const ticket of SERVICE_TICKETS) {
      assert(scenarios.has(ticket.scenarioId), `Missing scenario for ${ticket.id}: ${ticket.scenarioId}`);
    }
  });
});

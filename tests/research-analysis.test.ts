import test from 'node:test';
import assert from 'node:assert/strict';
import { compareResearchCaptures, summarizeResearch, type ResearchCapture } from '../src/lib/research/analysis.ts';

const cap = (number: number, usernames: string[], sourceType = 'profile_suggestions'): ResearchCapture => ({
  id: `c${number}`, number, capturedAt: `2026-10-${String(number).padStart(2, '0')}T12:00:00.000Z`, sourceType, usernames,
});

test('pairwise comparison reports shared, added, removed, and overlap metrics', () => {
  const result = compareResearchCaptures(cap(1, ['a', 'b', 'c']), cap(2, ['b', 'a', 'd']));
  assert.equal(result.sharedCount, 2);
  assert.equal(result.addedCount, 1);
  assert.equal(result.removedCount, 1);
  assert.equal(result.jaccardSimilarity, 0.5);
  assert.equal(result.rankChangedCount, 2);
  assert.equal(result.rankCorrelation, -1);
});

test('summary counts recurrence once per capture and normalizes usernames', () => {
  const result = summarizeResearch([
    cap(2, ['@Alpha', 'beta', 'beta']),
    cap(1, ['alpha', 'gamma']),
    cap(3, ['beta', 'delta']),
  ]);
  assert.equal(result.captureCount, 3);
  assert.equal(result.uniqueAccounts, 4);
  assert.equal(result.totalObservations, 6);
  assert.equal(result.recurringAccounts, 2);
  assert.equal(result.recurrenceRate, 0.5);
  assert.equal(result.pairwise.length, 2);
});

test('one capture is explicitly insufficient for temporal comparisons', () => {
  const result = summarizeResearch([cap(1, ['one'])]);
  assert.equal(result.meanJaccardSimilarity, null);
  assert.match(result.interpretation[0], /at least two observations/i);
});

test('empty captures do not produce NaN metrics', () => {
  const result = compareResearchCaptures(cap(1, []), cap(2, []));
  assert.equal(result.jaccardSimilarity, 1);
  assert.equal(result.rankCorrelation, null);
  assert.equal(summarizeResearch([]).recurrenceRate, 0);
});

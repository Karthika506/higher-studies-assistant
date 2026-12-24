import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areAllChecklistItemsComplete,
  buildDashboardDataObjects,
  classifyDeadlineStatus,
  computeAvgPrepReadiness,
  computeTopicReadinessPct,
  DEADLINE_STATUS_META,
  deduplicateResources,
  extractDomain,
  getDaysUntilDeadline,
  getDeadlineUrgency,
  getNextClosestAdmission,
  mergeChecklist,
  parseWeakAreas,
  shouldTriggerAdmissionConfetti,
  shouldTriggerLearningConfetti,
  sortAdmissionsByDeadline,
  summarizeDeadlineCounts,
} from './domainLogic';
import { createSeedWorkspace } from '../data/seed';

test('computeTopicReadinessPct and computeAvgPrepReadiness compute accurate percentages', () => {
  const seed = createSeedWorkspace();
  const alexLearning = seed.learning.filter((l) => l.student_id === 'demo_student_1');
  // 156/165 = 95%, 152/158 = 96%, 106/100 = 100% -> avg (95+96+100)/3 = 97%
  assert.equal(computeTopicReadinessPct(alexLearning[0]), 95);
  assert.equal(computeTopicReadinessPct(alexLearning[1]), 96);
  assert.equal(computeTopicReadinessPct(alexLearning[2]), 100);
  assert.equal(computeAvgPrepReadiness(alexLearning), 97);
  assert.equal(computeAvgPrepReadiness([]), 0);
});

test('getDaysUntilDeadline and getDeadlineUrgency classify deadlines accurately', () => {
  const ref = new Date(2026, 11, 13); // 2026-12-13 local
  assert.equal(getDaysUntilDeadline('2026-12-15', ref), 2);
  assert.equal(getDaysUntilDeadline('2027-01-15', ref), 33);
  assert.equal(getDaysUntilDeadline('2027-02-01', ref), 50);
  assert.equal(getDaysUntilDeadline('2027-04-01', ref), 109);

  assert.equal(getDeadlineUrgency(2, 'IN_PROGRESS'), 'critical');
  assert.equal(getDeadlineUrgency(33, 'SHORTLISTED'), 'warning');
  assert.equal(getDeadlineUrgency(109, 'SHORTLISTED'), 'normal');
  assert.equal(getDeadlineUrgency(2, 'SUBMITTED'), 'done');
});

test('classifyDeadlineStatus applies exact 4-category rules and colors', () => {
  const ref = new Date(2026, 11, 13);
  assert.equal(classifyDeadlineStatus('2026-12-06', false, ref), 'overdue');
  assert.equal(classifyDeadlineStatus('2026-12-06', true, ref), 'completed');
  assert.equal(classifyDeadlineStatus('2026-12-25', false, ref), 'pending_soon');
  assert.equal(classifyDeadlineStatus('2027-01-12', false, ref), 'pending_soon'); // exactly 30 days
  assert.equal(classifyDeadlineStatus('2027-01-13', false, ref), 'pending_safe'); // 31 days
  assert.equal(classifyDeadlineStatus('', false, ref), 'pending_safe');

  assert.equal(DEADLINE_STATUS_META.overdue.color, '#EF4444');
  assert.equal(DEADLINE_STATUS_META.completed.color, '#22C55E');
  assert.equal(DEADLINE_STATUS_META.pending_safe.color, '#84CC16');
  assert.equal(DEADLINE_STATUS_META.pending_soon.color, '#F97316');
});

test('buildDashboardDataObjects and summarizeDeadlineCounts cover all 4 statuses for Alex Chen', () => {
  const seed = createSeedWorkspace();
  const alexLearning = seed.learning.filter((l) => l.student_id === 'demo_student_1');
  const alexAdmissions = seed.admissions.filter((a) => a.student_id === 'demo_student_1');
  const items = buildDashboardDataObjects(alexLearning, alexAdmissions);
  const counts = summarizeDeadlineCounts(items);

  assert.equal(items.length, 6);
  assert.equal(counts.overdue, 1);
  assert.equal(counts.pending_soon, 2);
  assert.equal(counts.pending_safe, 2);
  assert.equal(counts.completed, 1);
  assert.equal(items[0].deadlineStatus, 'overdue');
});

test('sortAdmissionsByDeadline and getNextClosestAdmission pick earliest active school', () => {
  const seed = createSeedWorkspace();
  const alexAdmissions = seed.admissions.filter((a) => a.student_id === 'demo_student_1');
  const sorted = sortAdmissionsByDeadline(alexAdmissions);
  assert.deepEqual(
    sorted.map((s) => s.university_name),
    ['Georgia Tech', 'TU Munich', 'Arizona State University']
  );
  const next = getNextClosestAdmission(alexAdmissions);
  assert.equal(next?.record.university_name, 'TU Munich');
});

test('mergeChecklist updates targeted keys without overwriting untouched fields', () => {
  const existing = { SOP: 'Draft', LORs: '2/3', Transcript: 'Ready' };
  const updated = mergeChecklist(existing, { sop: 'Finalized', Resume: 'Ready' });
  assert.deepEqual(updated, {
    SOP: 'Finalized',
    LORs: '2/3',
    Transcript: 'Ready',
    Resume: 'Ready',
  });
  assert.equal(areAllChecklistItemsComplete(updated), false);
  const completed = mergeChecklist(updated, { LORs: '3/3' });
  assert.equal(areAllChecklistItemsComplete(completed), true);
});

test('deduplicateResources filters duplicates per student and normalizes URLs', () => {
  const seed = createSeedWorkspace();
  const existing = seed.resources;
  const result = deduplicateResources(existing, [
    {
      student_id: 'demo_student_1',
      title: 'Duplicate DAAD',
      url: 'https://www.daad.de/en/studying-in-germany/scholarships',
      category: 'SCHOLARSHIP',
      target_exam_or_topic: 'Germany',
      summary: 'Duplicate without trailing slash',
    },
    {
      student_id: 'demo_student_1',
      title: 'Khan Academy Probability',
      url: 'https://www.khanacademy.org/math/statistics-probability',
      category: 'STUDY_MATERIAL',
      target_exam_or_topic: 'Probability',
      summary: 'Free probability lessons.',
    },
  ]);

  assert.equal(result.skippedDuplicates, 1);
  assert.equal(result.added.length, 1);
  assert.equal(result.added[0].source_domain, 'khanacademy.org');
  assert.equal(extractDomain('https://www.ets.org/gre'), 'ets.org');
});

test('confetti triggers fire only on genuine state transitions', () => {
  const seed = createSeedWorkspace();
  const quant = seed.learning[0];
  assert.equal(
    shouldTriggerLearningConfetti(quant, { ...quant, score_or_progress_pct: 160 }),
    false
  );
  assert.equal(
    shouldTriggerLearningConfetti(quant, { ...quant, score_or_progress_pct: 165 }),
    true
  );
  assert.equal(
    shouldTriggerLearningConfetti(quant, { ...quant, status: 'COMPLETED' }),
    true
  );

  const gt = seed.admissions[0];
  assert.equal(
    shouldTriggerAdmissionConfetti(gt, {
      ...gt,
      checklist_json: { ...gt.checklist_json, SOP: 'Finalized' },
    }),
    false
  );
  assert.equal(
    shouldTriggerAdmissionConfetti(gt, {
      ...gt,
      checklist_json: { SOP: 'Finalized', LORs: '3/3', Transcript: 'Ready' },
    }),
    true
  );
  assert.equal(
    shouldTriggerAdmissionConfetti(gt, { ...gt, application_status: 'SUBMITTED' }),
    true
  );
});

test('parseWeakAreas handles None and comma-separated topics', () => {
  assert.deepEqual(parseWeakAreas('Probability, Combinatorics'), [
    'Probability',
    'Combinatorics',
  ]);
  assert.deepEqual(parseWeakAreas('None'), []);
  assert.deepEqual(parseWeakAreas(''), []);
});

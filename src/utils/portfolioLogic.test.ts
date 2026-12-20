import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_ROADMAP_NODES, INITIAL_UPDATES } from '../data/seed';
import {
  THEME_PRESETS,
  buildContributionHeatmap,
  buildPortfolioViewExcelRows,
  buildResumeDownloadExcelRows,
  buildRoadmapSvgPath,
  calculateOverallRoadmapProgress,
  clampProgress,
  countRoadmapByStatus,
  darkenHex,
  detectDeviceType,
  filterAndGroupUpdates,
  formatDisplayDate,
  hexToRgbTuple,
  isValidHexColor,
  matchRoute,
  slugify,
  validateContactForm,
  validateResumeDownloadForm,
  validateUpdateDraft,
} from './portfolioLogic';

test('matchRoute resolves all portfolio routes including dynamic slugs', () => {
  assert.deepEqual(matchRoute('/'), { page: 'home' });
  assert.deepEqual(matchRoute('/about/'), { page: 'about' });
  assert.deepEqual(matchRoute('/projects'), { page: 'projects' });
  assert.deepEqual(matchRoute('/projects/medibook'), { page: 'project-detail', slug: 'medibook' });
  assert.deepEqual(matchRoute('/roadmap'), { page: 'roadmap' });
  assert.deepEqual(matchRoute('/updates'), { page: 'updates' });
  assert.deepEqual(matchRoute('/updates/saylor-cs201-elementary-data-structures'), {
    page: 'update-detail',
    slug: 'saylor-cs201-elementary-data-structures',
  });
  assert.deepEqual(matchRoute('/contact'), { page: 'contact' });
  assert.deepEqual(matchRoute('/admin'), { page: 'admin' });
  assert.deepEqual(matchRoute('/does-not-exist'), { page: 'not-found' });
});

test('slugify and clampProgress sanitize inputs cleanly', () => {
  assert.equal(slugify('Hello, AI World!! 2026'), 'hello-ai-world-2026');
  assert.equal(clampProgress(-12), 0);
  assert.equal(clampProgress(140), 100);
  assert.equal(clampProgress(Number.NaN), 0);
  assert.equal(clampProgress(72.6), 73);
});

test('roadmap progress calculation and status counts are accurate', () => {
  const pct = calculateOverallRoadmapProgress(INITIAL_ROADMAP_NODES);
  // 3 done (300) + 78 + 45 = 423 / 10 = 42
  assert.equal(pct, 42);
  assert.equal(calculateOverallRoadmapProgress([]), 0);

  const counts = countRoadmapByStatus(INITIAL_ROADMAP_NODES);
  assert.equal(counts.done, 3);
  assert.equal(counts.in_progress, 2);
  assert.equal(counts.upcoming, 5);
  assert.equal(counts.paused, 0);
});

test('buildRoadmapSvgPath generates valid cubic curve commands', () => {
  const path = buildRoadmapSvgPath(INITIAL_ROADMAP_NODES);
  assert.ok(path.startsWith('M 80 325'));
  assert.ok(path.includes(' C '));
  assert.equal(buildRoadmapSvgPath([]), '');
});

test('filterAndGroupUpdates filters by category and search query and groups by year', () => {
  const all = filterAndGroupUpdates(INITIAL_UPDATES, 'All');
  assert.equal(all[0].year, '2026');
  assert.equal(all[1].year, '2025');

  const achievements = filterAndGroupUpdates(INITIAL_UPDATES, 'Achievement');
  assert.ok(achievements.every((g) => g.items.every((i) => i.category === 'Achievement')));

  const saylor = filterAndGroupUpdates(INITIAL_UPDATES, 'All', 'saylor');
  assert.equal(saylor.length, 1);
  assert.equal(saylor[0].items[0].id, 'upd-saylor-cs201');
});

test('validateContactForm rejects honeypot, short messages, and bad emails', () => {
  const spam = validateContactForm({
    name: 'Bot',
    email: 'bot@example.com',
    subject: 'Hi',
    message: 'Testing spam trap message content',
    honeypot: 'http://spam.link',
  });
  assert.equal(spam.valid, false);

  const bad = validateContactForm({
    name: 'A',
    email: 'not-an-email',
    subject: 'X',
    message: 'Short',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.subject);
  assert.ok(bad.errors.message);

  const ok = validateContactForm({
    name: 'Hiring Lead',
    email: 'lead@company.com',
    subject: 'Internship chat',
    message: 'Would love to connect about an AI engineering internship.',
  });
  assert.equal(ok.valid, true);
});

test('validateUpdateDraft validates required post fields', () => {
  assert.equal(
    validateUpdateDraft({ title: 'Hi', excerpt: 'no', body: 'no', date: 'bad' }).valid,
    false,
  );
  assert.equal(
    validateUpdateDraft({
      title: 'Shipped RAG Demo',
      excerpt: 'Built a compact document QA prototype in Python.',
      body: 'Full writeup describing chunking, embeddings, and evaluation results.',
      date: '2026-11-01',
    }).valid,
    true,
  );
});

test('buildContributionHeatmap returns 52 weeks x 7 days deterministically', () => {
  const a = buildContributionHeatmap(9540, '2026-12-19');
  const b = buildContributionHeatmap(9540, '2026-12-19');
  assert.equal(a.weeks.length, 52);
  assert.equal(a.weeks[0].length, 7);
  assert.equal(a.total, b.total);
  assert.ok(a.total > 0);
  assert.ok(a.weeks[51][6].label.includes('December'));
});

test('formatDisplayDate formats YYYY-MM-DD nicely', () => {
  assert.equal(formatDisplayDate('2026-10-17'), 'Oct 17, 2026');
  assert.equal(formatDisplayDate('2025-09-16'), 'Sep 16, 2025');
});

test('validateResumeDownloadForm enforces valid email and purpose', () => {
  assert.equal(
    validateResumeDownloadForm({ email: 'bad', purpose: 'Hiring / Recruiting' }).valid,
    false,
  );
  assert.equal(
    validateResumeDownloadForm({ email: 'hr@acme.com', purpose: 'Invalid Purpose' }).valid,
    false,
  );
  assert.equal(
    validateResumeDownloadForm({
      email: 'hr@acme.com',
      name: 'Acme Talent',
      purpose: 'Internship Opportunity',
      note: 'Summer 2027 AI role',
    }).valid,
    true,
  );
});

test('detectDeviceType and Excel row builders produce clean tabular output', () => {
  assert.equal(detectDeviceType(390), 'Mobile');
  assert.equal(detectDeviceType(768), 'Tablet');
  assert.equal(detectDeviceType(1440), 'Desktop');

  const dlRows = buildResumeDownloadExcelRows([
    {
      id: 'dl_1',
      email: 'recruiter@co.com',
      name: 'Recruiter',
      purpose: 'Hiring / Recruiting',
      note: 'ML Intern',
      sourcePage: '/about',
      verified: true,
      verifiedBy: 'google',
      createdAt: '2026-12-19T12:00:00.000Z',
    },
  ]);
  assert.equal(dlRows.length, 1);
  assert.equal(dlRows[0].Email, 'recruiter@co.com');
  assert.equal(dlRows[0].Verified, 'Yes (Google)');
  assert.equal(dlRows[0].Purpose, 'Hiring / Recruiting');

  const viewRows = buildPortfolioViewExcelRows([
    {
      id: 'vw_1',
      path: '/',
      referrer: 'Direct',
      device: 'Desktop',
      createdAt: '2026-12-19T12:00:00.000Z',
    },
  ]);
  assert.equal(viewRows.length, 1);
  assert.equal(viewRows[0]['Page Path'], '/');
  assert.equal(viewRows[0].Device, 'Desktop');
});

test('theme color helpers validate hex, convert RGB tuple, and darken accurately', () => {
  assert.equal(isValidHexColor('#F0352A'), true);
  assert.equal(isValidHexColor('#1d4ed8'), true);
  assert.equal(isValidHexColor('not-a-color'), false);
  assert.equal(hexToRgbTuple('#F0352A'), '240, 53, 42');
  assert.equal(hexToRgbTuple('bad'), '240, 53, 42');
  assert.equal(darkenHex('#FFFFFF', 0.5), '#808080');
  assert.ok(THEME_PRESETS.length >= 6);
});

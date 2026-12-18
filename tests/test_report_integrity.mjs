import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const FloodReportIntegrity = require('../site/report-integrity.js');

test('accepts direct public article links and rejects invalid/placeholder/private URLs', () => {
  const validUrls = [
    'https://publisher.co.id/berita/2026/01/12/banjir',
    'https://publisher.com/article?id=42',
    'https://publisher.id/flood-update.html',
    'https://172.15.0.1/article',
    'https://172.32.0.1/article',
  ];
  for (const source_url of validUrls) {
    assert.equal(FloodReportIntegrity.isPublishable({ source_url }), true, `expected valid: ${source_url}`);
  }

  const invalidUrls = [
    null,
    '',
    '   ',
    '/relative/path',
    'javascript:alert(1)',
    'https://publisher.co.id/bad url',
    'https://user:pass@publisher.co.id/story',
    'https://publisher.co.id:bad/story',
    'https://example.com/story',
    'https://sub.example.org/story',
    'https://example.com./story',
    'https://localhost/story',
    'https://localhost./story',
    'https://sub.localhost/story',
    'http://127.0.0.1/story',
    'http://10.0.0.1/story',
    'http://169.254.169.254/latest/meta-data',
    'http://192.168.1.1/story',
    'http://172.16.0.1/story',
    'http://172.31.255.255/story',
    'http://0.0.0.0/story',
    'http://0.1.2.3/story',
    'http://[::1]/story',
    'http://[::ffff:127.0.0.1]/story',
    'https://publisher.co.id/',
    'https://publisher.co.id/index.html',
    'https://publisher.co.id/news',
    'https://publisher.co.id/berita',
  ];
  for (const source_url of invalidUrls) {
    assert.equal(FloodReportIntegrity.isPublishable({ source_url }), false, `expected invalid: ${source_url}`);
  }
});

test('enforces recursive fail-closed screening on supporting_records and handles cycles', () => {
  const validWithSupport = {
    source_url: 'https://publisher.id/main-story',
    supporting_records: [{ source_url: 'https://publisher.id/support-story' }],
  };
  assert.equal(FloodReportIntegrity.isPublishable(validWithSupport), true);

  const invalidNestedSupport = {
    source_url: 'https://publisher.id/main-story',
    supporting_records: [
      {
        source_url: 'https://publisher.id/support-story',
        supporting_records: [{ source_url: 'https://example.com/placeholder' }],
      },
    ],
  };
  assert.equal(FloodReportIntegrity.isPublishable(invalidNestedSupport), false);

  const malformedSupport = {
    source_url: 'https://publisher.id/main-story',
    supporting_records: { invalid: true },
  };
  assert.equal(FloodReportIntegrity.isPublishable(malformedSupport), false);

  const cyclic = { source_url: 'https://publisher.id/main-story', supporting_records: [] };
  cyclic.supporting_records.push(cyclic);
  assert.equal(FloodReportIntegrity.isPublishable(cyclic), false);

  assert.deepEqual(
    FloodReportIntegrity.filterRecords([validWithSupport, invalidNestedSupport, malformedSupport, null]),
    [validWithSupport]
  );
  assert.deepEqual(FloodReportIntegrity.filterRecords(null), []);
});

// Runs the page's own arithmetic against the published release files.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';

const site = new URL('../site/', import.meta.url);
const read = path => readFileSync(new URL(path, site), 'utf8');
const json = path => JSON.parse(read('data/latest/' + path));
const page = vm.createContext({ document: {}, location: { hash: '', pathname: '/' }, Intl, URL, URLSearchParams, AbortSignal });
for (const file of ['report-integrity.js', 'text.js', 'core.js', 'stories.js']) vm.runInContext(read(file), page, { filename: file });
const run = code => vm.runInContext(code, page);
page.input = { manifest: json('build_manifest.json'), core: json('atlas/core.json'), districts: json('atlas/districts.json'), stories: json('atlas/stories.json') };
run('DB.manifest=input.manifest;DB.core=input.core;DB.dnames=new Map(input.districts);DB.stories=input.stories');

test('the month limits written into the page match the release', () => {
  const months = page.input.manifest.metric_assets.province.months;
  assert.equal(run('mIso(FLOOD0)'), months[0]);
  assert.equal(run('mIso(FLOODX)'), months.at(-1));
  assert.equal(run('mIso(NEWS0)'), page.input.manifest.news_response.first_month);
  assert.equal(run('mIso(NM-1)'), page.input.manifest.news_response.last_month);
});

test('every province matches the all-time summary for events, area and coverage', () => {
  const rows = json('metrics/province/summary_all_time.json');
  assert.equal(rows.length, 38);
  for (const row of rows) {
    const got = m => run(`agg('${row.code}','${m}',FLOOD0,FLOODX)`);
    assert.equal(got('ev'), row.unique_event_count, row.code);
    assert.ok(Math.abs(got('area') - row.sum_intersection_area_km2) < 20, `${row.code} area`);
    assert.ok(Math.abs(got('cov') - row.max_coverage_ratio) < 1e-4, `${row.code} coverage`);
  }
});

test('response totals match the release', () => {
  for (const [code, months] of Object.entries(json('news/response_province.json').data)) {
    const want = Object.values(months).flat().reduce((a, b) => a + b, 0);
    assert.equal(run(`coded('${code}',0,NM-1)`), want, code);
  }
});

test('report counts match the eligible reports in the release', () => {
  const eligible = page.FloodReportIntegrity.isPublishable;
  const want = {};
  for (const entry of json('regencies/index.json')) {
    want[entry.admin_code] = json(entry.events_path)
      .flatMap(e => [e, ...(e.supporting_records || [])])
      .filter(r => eligible({ source_url: r.source_url })).length;
  }
  for (const [code, count] of Object.entries(want)) assert.equal(run(`agg('${code}','news',0,NM-1)`), count, code);
  assert.equal(run(`agg('ID','news',0,NM-1)`), Object.values(want).reduce((a, b) => a + b, 0));
});

test('links shared from the earlier map still open the same place, period and measure', () => {
  const open = query => run(`S.scope='ID';readOldLink(new URLSearchParams('${query}'));[S.view,S.scope,S.lv,mIso(S.from),mIso(S.to),S.metric].join()`);
  assert.equal(open('level=regency&code=31.71&from=2020-01&to=2020-02&metric=flood_days'), 'dash,31.71,regency,2020-01,2020-02,days');
  assert.equal(open('level=district'), 'dash,ID,district,2000-04,2026-02,ev');
  assert.equal(open('level=regency&code=31.71&view=reports'), 'news,31.71,regency,2000-04,2026-02,ev');
  assert.equal(open('code=%3Cscript%3E&from=bad'), 'dash,ID,province,2000-04,2026-02,ev');
  assert.equal(run(`readOldLink(new URLSearchParams('lang=en'))`), false);
});

test('the address round-trips every map level', () => {
  for (const level of ['province', 'regency', 'district']) {
    run(`Object.assign(S,{view:'dash',scope:'ID',lv:'${level}',metric:'ev',from:301,to:312});location.hash='#'+toHash();S.lv='';readHash()`);
    assert.equal(run('S.lv'), level);
  }
});

test('the address keeps the map background', () => {
  for (const base of ['map', 'imagery', 'hybrid', 'atlas']) for (const lv of ['province', 'regency']) {
    run(`Object.assign(S,{view:'dash',scope:'ID',lv:'${lv}',base:'${base}',metric:'ev',from:301,to:312});location.hash='#'+toHash();S.base=S.lv='';readHash()`);
    assert.equal(run('S.base+S.lv'), base + lv);
  }
  run(`S.base='map'`);
});

test('English and Indonesian text have the same keys', () => {
  const keys = lang => run(`Object.keys(TEXT.${lang}).sort().join()`);
  assert.equal(keys('en'), keys('id'));
  assert.equal(run('Object.keys(TEXT.en.m).join()'), run('Object.keys(TEXT.id.m).join()'));
});

test('fixed numbers in the stories still hold', () => {
  const stories = page.input.stories;
  assert.equal(stories.peaks, 79);
  assert.equal(stories.demak.n, Math.max(...run(`allOf('regency').filter(c=>c.startsWith('33.')).map(c=>agg(c,'news',0,NM-1))`)));
  // "May or June was the busiest month for rob headlines in 8 of the 10 years"
  const tidal = json('atlas/news/33.json').filter(r => r[0] === '33.21' && /\brob\b|\bair pasang\b/i.test(r[2]));
  let hits = 0;
  for (let year = 2016; year <= 2025; year++) {
    const months = Array(12).fill(0);
    for (const r of tidal) if (r[1].startsWith(String(year))) months[+r[1].slice(5, 7) - 1]++;
    if (Math.max(months[4], months[5]) === Math.max(...months)) hits++;
  }
  assert.equal(hits, 8);
  // "the highest count for any province in any month since 2000"
  const top = run(`Math.max(...allOf('province').flatMap(c=>[...series(c).ev]))`);
  assert.equal(run(`agg('11','ev',311,311)`), top);
  // "more than fiftyfold in fifteen years"
  assert.ok(run('yearSum(2025)/yearSum(2010)') > 50);
});

test('district files cover every province', () => {
  const files = dir => readdirSync(new URL('data/latest/atlas/' + dir, site)).length;
  assert.deepEqual([files('geo'), files('district')], [38, 38]);
});

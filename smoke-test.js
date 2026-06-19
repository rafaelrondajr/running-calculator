'use strict';

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, 'script.js'), 'utf8');

const dom = new JSDOM(html, { runScripts: 'outside-only' });
const { window } = dom;
const { document } = window;
window.eval(js);

let failures = 0;
function check(name, got, want) {
  const pass = got === want;
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name} => ${JSON.stringify(got)}${pass ? '' : ` (expected ${JSON.stringify(want)})`}`);
}

function setValue(id, value) {
  const el = document.getElementById(id);
  el.value = value;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}

function click(selector) {
  document.querySelector(selector).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

const text = (id) => document.getElementById(id).textContent;

// --- Scenario 1: 21 km in 2:30:00, solve for pace ---
setValue('distance-input', '21');
setValue('time-h', '2');
setValue('time-m', '30');
setValue('time-s', '0');

check('primary pace', text('primary-value'), '7:09'); // 7:08.57 rounded
check('primary label', text('primary-label'), 'min / km');
check('pace /km', text('res-pace-km'), '7:09');
check('speed km/h', text('res-speed-kmh'), '8.4');
check('mile pace hidden in km mode', document.getElementById('res-block-pace-mi').hidden, true);
check('mph hidden in km mode', document.getElementById('res-block-speed-mph').hidden, true);
check('km pace visible in km mode', document.getElementById('res-block-pace-km').hidden, false);
check('seg 400m', text('seg-400'), '2:51');
check('seg 1 mile', text('seg-1mi'), '11:30');
check('pace fields filled', document.getElementById('pace-m').value + ':' + document.getElementById('pace-s').value, '7:9');

const splitRows = document.querySelectorAll('#splits-table tbody tr');
check('splits row count', splitRows.length, 21);
check('last split cumulative', splitRows[20].cells[2].textContent, '2:30:00');
check('splits card visible', document.getElementById('splits-card').hidden, false);

const predRows = document.querySelectorAll('#predictions-table tbody tr');
check('prediction rows', predRows.length, 5);
check('16K prediction', predRows[2].cells[0].textContent, '16K');
check('marathon prediction', predRows[4].cells[1].textContent, '5:14:17'); // riegel(9000, 21, 42.195)

check('training rows', document.querySelectorAll('#training-table tbody tr').length, 4);
check('training columns', document.querySelectorAll('#training-table tbody tr')[0].cells.length, 4);
check('training speed header (km)', text('train-speed-head'), 'Speed km/h');
check('training speed format', /^\d+(\.\d)? – \d+(\.\d)?$/.test(document.querySelectorAll('#training-table tbody tr')[0].cells[2].textContent), true);
check('training pace cell data-label (km)', document.querySelectorAll('#training-table tbody tr')[0].cells[1].dataset.label, 'Pace /km');
check('training speed cell data-label (km)', document.querySelectorAll('#training-table tbody tr')[0].cells[2].dataset.label, 'Speed km/h');
check('training zone-name class', document.querySelectorAll('#training-table tbody tr')[0].cells[0].classList.contains('zone-name'), true);

// --- Calories: defaults to 85 kg, shown automatically over 21 km ---
check('default weight 85', document.getElementById('weight-input').value, '85');
check('calories visible by default', document.getElementById('calories-result').hidden, false);
check('calories at default weight', text('res-calories'), '1,849'); // 85 × 21 × 1.036
// Editing the weight recomputes: 70 kg over 21 km ≈ 1523 kcal
setValue('weight-input', '70');
check('calories visible', document.getElementById('calories-result').hidden, false);
check('calories value', text('res-calories'), '1,523');

// --- Scenario 2: half marathon preset ---
click('.preset-btn[data-km="21.0975"]');
check('preset distance', document.getElementById('distance-input').value, '21.1');
check('half pace', text('res-pace-km'), '7:07'); // 7:06.6 rounded

// --- Scenario 3: solve for time, 10 km @ 5:00/km ---
click('.solve-btn[data-solve="time"]');
setValue('distance-input', '10');
setValue('pace-m', '5');
setValue('pace-s', '0');
check('solved time', text('primary-value'), '50:00');
check('time fields', ['time-h', 'time-m', 'time-s'].map((id) => document.getElementById(id).value).join(':'), '0:50:0');

// --- Scenario 3b: editable speed (treadmill), still solving for time over 10 km ---
check('speed synced from pace', document.getElementById('speed-input').value, '12');
setValue('speed-input', '10');
check('speed sets pace fields', ['pace-m', 'pace-s'].map((id) => document.getElementById(id).value).join(':'), '6:0');
check('time from speed', text('primary-value'), '1:00:00');
setValue('pace-m', '5');
setValue('pace-s', '0');
check('pace updates speed', document.getElementById('speed-input').value, '12');
check('time back', text('primary-value'), '50:00');

// --- Scenario 4: solve for distance, 50:00 @ 5:00/km ---
click('.solve-btn[data-solve="distance"]');
setValue('time-h', '0');
setValue('time-m', '50');
setValue('time-s', '0');
check('solved distance', document.getElementById('distance-input').value, '10');
check('distance label', text('primary-label'), 'km');

// --- Scenario 5: unit toggle converts values ---
click('.solve-btn[data-solve="pace"]');
setValue('distance-input', '10');
setValue('time-h', '0');
setValue('time-m', '50');
setValue('time-s', '0');
click('#unit-group .config-btn[data-unit="mi"]');
check('distance converted to miles', document.getElementById('distance-input').value, '6.21');
check('pace in /mi', text('primary-value'), '8:03'); // 5:00/km -> 8:02.8/mi
check('pace label /mi', text('primary-label'), 'min / mile');
check('splits head', text('splits-dist-head'), 'mi');
check('mile pace shown in mi mode', document.getElementById('res-block-pace-mi').hidden, false);
check('mph value in mi mode', text('res-speed-mph'), '7.5'); // 12 km/h
check('km pace hidden in mi mode', document.getElementById('res-block-pace-km').hidden, true);
check('km/h hidden in mi mode', document.getElementById('res-block-speed-kmh').hidden, true);
check('speed input in mph', document.getElementById('speed-input').value, '7.5'); // 12 km/h
check('speed unit label', text('speed-unit-label'), 'mph');
check('training speed header (mi)', text('train-speed-head'), 'Speed mph');
click('#unit-group .config-btn[data-unit="km"]');

// --- Scenario 6: empty inputs show dashes, cards hidden ---
setValue('distance-input', '');
check('empty primary', text('primary-value'), '—');
check('splits hidden', document.getElementById('splits-card').hidden, true);
check('predictions hidden', document.getElementById('predictions-card').hidden, true);

console.log(failures === 0 ? '\nAll smoke tests passed.' : `\n${failures} test(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);

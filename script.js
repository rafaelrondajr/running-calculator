'use strict';

/* ============ Constants ============ */
const KM_PER_MILE = 1.609344;
const RIEGEL_EXP = 1.06;
const RACES = [
  { name: '5K', km: 5 },
  { name: '10K', km: 10 },
  { name: '16K', km: 16 },
  { name: 'Half Marathon', km: 21.0975 },
  { name: 'Marathon', km: 42.195 },
];
// Multipliers applied to equivalent 5K race pace (sec/km)
const TRAINING_ZONES = [
  { name: 'Interval / VO₂max', lo: 0.94, hi: 1.0, purpose: 'Short hard repeats, builds top-end speed' },
  { name: 'Tempo / Threshold', lo: 1.06, hi: 1.1, purpose: 'Comfortably hard, 20–40 min sustained' },
  { name: 'Easy', lo: 1.25, hi: 1.4, purpose: 'Conversational, most of your weekly volume' },
  { name: 'Long run', lo: 1.3, hi: 1.5, purpose: 'Relaxed endurance, builds aerobic base' },
];
const KCAL_PER_KG_KM = 1.036;

/* ============ Pure math (seconds, kilometers) ============ */
function paceFromTimeDistance(timeSec, distKm) {
  return timeSec / distKm; // sec per km
}

function timeFromPaceDistance(paceSecKm, distKm) {
  return paceSecKm * distKm;
}

function distanceFromTimePace(timeSec, paceSecKm) {
  return timeSec / paceSecKm;
}

function riegel(timeSec, distKm, targetKm) {
  return timeSec * Math.pow(targetKm / distKm, RIEGEL_EXP);
}

/* ============ Formatting ============ */
function formatTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '—';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatPace(secPerUnit) {
  if (!isFinite(secPerUnit) || secPerUnit <= 0) return '—';
  const total = Math.round(secPerUnit);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatNum(n, decimals = 2) {
  if (!isFinite(n) || n <= 0) return '—';
  return n.toFixed(decimals).replace(/\.?0+$/, '');
}

/* ============ State ============ */
let unit = 'km'; // 'km' | 'mi'
let solveFor = 'pace'; // 'pace' | 'time' | 'distance'
let weightUnit = 'kg';

const $ = (id) => document.getElementById(id);

const els = {
  distance: $('distance-input'),
  timeH: $('time-h'),
  timeM: $('time-m'),
  timeS: $('time-s'),
  paceM: $('pace-m'),
  paceS: $('pace-s'),
  weight: $('weight-input'),
};
// Kept out of `els` so it gets its own handler instead of the generic recalc listener
const speedEl = $('speed-input');

/* ============ Input reading (internal units: km, sec, sec/km) ============ */
function unitKm() {
  return unit === 'km' ? 1 : KM_PER_MILE;
}

function readDistanceKm() {
  const v = parseFloat(els.distance.value);
  if (!isFinite(v) || v <= 0) return null;
  return v * unitKm();
}

function readTimeSec() {
  const h = parseFloat(els.timeH.value) || 0;
  const m = parseFloat(els.timeM.value) || 0;
  const s = parseFloat(els.timeS.value) || 0;
  if (els.timeH.value === '' && els.timeM.value === '' && els.timeS.value === '') return null;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}

function readPaceSecKm() {
  const m = parseFloat(els.paceM.value) || 0;
  const s = parseFloat(els.paceS.value) || 0;
  if (els.paceM.value === '' && els.paceS.value === '') return null;
  const perUnit = m * 60 + s;
  if (perUnit <= 0) return null;
  return perUnit / unitKm();
}

/* ============ Writing computed values back into the solved block ============ */
function writeDistance(distKm) {
  els.distance.value = distKm === null ? '' : +(distKm / unitKm()).toFixed(2);
}

function writeTime(sec) {
  if (sec === null) {
    els.timeH.value = els.timeM.value = els.timeS.value = '';
    return;
  }
  sec = Math.round(sec);
  els.timeH.value = Math.floor(sec / 3600);
  els.timeM.value = Math.floor((sec % 3600) / 60);
  els.timeS.value = sec % 60;
}

function writePace(paceSecKm) {
  if (paceSecKm === null) {
    els.paceM.value = els.paceS.value = '';
    return;
  }
  const perUnit = Math.round(paceSecKm * unitKm());
  els.paceM.value = Math.floor(perUnit / 60);
  els.paceS.value = perUnit % 60;
}

// Mirror the pace fields into the speed input (skipped while the user is typing speed)
function syncSpeedFromPace() {
  if (document.activeElement === speedEl) return;
  const paceSecKm = readPaceSecKm();
  if (!paceSecKm) {
    speedEl.value = '';
    return;
  }
  speedEl.value = Math.round((3600 / (paceSecKm * unitKm())) * 10) / 10;
}

/* ============ Recalculation ============ */
function recalc() {
  let distKm = solveFor === 'distance' ? null : readDistanceKm();
  let timeSec = solveFor === 'time' ? null : readTimeSec();
  let paceSecKm = solveFor === 'pace' ? null : readPaceSecKm();

  if (solveFor === 'pace' && distKm && timeSec) {
    paceSecKm = paceFromTimeDistance(timeSec, distKm);
    writePace(paceSecKm);
  } else if (solveFor === 'time' && distKm && paceSecKm) {
    timeSec = timeFromPaceDistance(paceSecKm, distKm);
    writeTime(timeSec);
  } else if (solveFor === 'distance' && timeSec && paceSecKm) {
    distKm = distanceFromTimePace(timeSec, paceSecKm);
    writeDistance(distKm);
  } else {
    // Incomplete inputs — clear the solved field and all outputs
    if (solveFor === 'pace') writePace(null);
    if (solveFor === 'time') writeTime(null);
    if (solveFor === 'distance') writeDistance(null);
    syncSpeedFromPace();
    renderResults(null, null, null);
    return;
  }

  syncSpeedFromPace();
  renderResults(distKm, timeSec, paceSecKm);
}

/* ============ Rendering ============ */
function renderResults(distKm, timeSec, paceSecKm) {
  const complete = distKm > 0 && timeSec > 0 && paceSecKm > 0;

  // Primary headline result depends on what we solved for
  const primaryLabelEl = $('primary-label');
  const primaryValueEl = $('primary-value');
  if (!complete) {
    primaryValueEl.textContent = '—';
    primaryLabelEl.textContent = solveFor;
  } else if (solveFor === 'pace') {
    const perUnit = paceSecKm * unitKm();
    primaryValueEl.textContent = formatPace(perUnit);
    primaryLabelEl.textContent = unit === 'km' ? 'min / km' : 'min / mile';
  } else if (solveFor === 'time') {
    primaryValueEl.textContent = formatTime(timeSec);
    primaryLabelEl.textContent = 'finish time';
  } else {
    primaryValueEl.textContent = formatNum(distKm / unitKm());
    primaryLabelEl.textContent = unit === 'km' ? 'km' : 'miles';
  }

  // Pace & speed in the selected unit system only
  $('res-block-pace-km').hidden = unit !== 'km';
  $('res-block-speed-kmh').hidden = unit !== 'km';
  $('res-block-pace-mi').hidden = unit !== 'mi';
  $('res-block-speed-mph').hidden = unit !== 'mi';
  $('res-pace-km').textContent = complete ? formatPace(paceSecKm) : '—';
  $('res-pace-mi').textContent = complete ? formatPace(paceSecKm * KM_PER_MILE) : '—';
  $('res-speed-kmh').textContent = complete ? formatNum(3600 / paceSecKm, 1) : '—';
  $('res-speed-mph').textContent = complete ? formatNum(3600 / (paceSecKm * KM_PER_MILE), 1) : '—';

  // Segment times
  $('seg-400').textContent = complete ? formatTime(paceSecKm * 0.4) : '—';
  $('seg-1k').textContent = complete ? formatTime(paceSecKm) : '—';
  $('seg-1mi').textContent = complete ? formatTime(paceSecKm * KM_PER_MILE) : '—';
  $('seg-5k').textContent = complete ? formatTime(paceSecKm * 5) : '—';

  renderSplits(complete ? distKm : null, paceSecKm);
  renderPredictions(complete ? distKm : null, timeSec);
  renderTraining(complete ? distKm : null, timeSec);
  renderCalories(complete ? distKm : null);
}

function renderSplits(distKm, paceSecKm) {
  const card = $('splits-card');
  if (!distKm) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  const unitName = unit === 'km' ? 'km' : 'mi';
  const distUnits = distKm / unitKm();
  const paceSecUnit = paceSecKm * unitKm();
  $('splits-dist-head').textContent = unitName;
  $('splits-sub').textContent = `even pace, per ${unit === 'km' ? 'kilometer' : 'mile'}`;

  const tbody = $('splits-table').querySelector('tbody');
  tbody.innerHTML = '';
  const whole = Math.floor(distUnits);
  const cap = 100; // safety cap for absurd distances
  for (let i = 1; i <= Math.min(whole, cap); i++) {
    addRow(tbody, [String(i), formatTime(paceSecUnit), formatTime(paceSecUnit * i)]);
  }
  // Final partial split (e.g. the last 0.0975 of a half marathon)
  if (distUnits - whole > 0.005 && whole < cap) {
    const row = addRow(tbody, [
      formatNum(distUnits),
      formatTime(paceSecUnit * (distUnits - whole)),
      formatTime(paceSecUnit * distUnits),
    ]);
    row.classList.add('highlight');
  } else if (tbody.lastElementChild) {
    tbody.lastElementChild.classList.add('highlight');
  }
}

function renderPredictions(distKm, timeSec) {
  const card = $('predictions-card');
  if (!distKm) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  $('pred-pace-head').textContent = unit === 'km' ? 'Pace /km' : 'Pace /mi';
  const tbody = $('predictions-table').querySelector('tbody');
  tbody.innerHTML = '';
  for (const race of RACES) {
    const predicted = riegel(timeSec, distKm, race.km);
    const pace = (predicted / race.km) * unitKm();
    const row = addRow(tbody, [race.name, formatTime(predicted), formatPace(pace)]);
    if (Math.abs(race.km - distKm) < 0.01) row.classList.add('highlight');
  }
}

function renderTraining(distKm, timeSec) {
  const card = $('training-card');
  if (!distKm) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  const paceHead = unit === 'km' ? 'Pace /km' : 'Pace /mi';
  const speedHead = unit === 'km' ? 'Speed km/h' : 'Speed mph';
  $('train-pace-head').textContent = paceHead;
  $('train-speed-head').textContent = speedHead;
  const fiveKPace = riegel(timeSec, distKm, 5) / 5; // sec/km at 5K effort
  const tbody = $('training-table').querySelector('tbody');
  tbody.innerHTML = '';
  for (const zone of TRAINING_ZONES) {
    // zone.lo is the faster pace (smaller number) → higher speed
    const paceLo = fiveKPace * zone.lo * unitKm(); // sec per selected unit, faster
    const paceHi = fiveKPace * zone.hi * unitKm(); // sec per selected unit, slower
    const pace = `${formatPace(paceLo)} – ${formatPace(paceHi)}`;
    const speed = `${formatNum(3600 / paceHi, 1)} – ${formatNum(3600 / paceLo, 1)}`;
    const row = addRow(tbody, [zone.name, pace, speed, zone.purpose]);
    // data-label drives the stacked card layout on mobile (see CSS)
    row.cells[0].classList.add('zone-name');
    row.cells[1].dataset.label = paceHead;
    row.cells[2].dataset.label = speedHead;
    row.lastElementChild.classList.add('purpose-cell');
  }
}

function renderCalories(distKm) {
  const weight = parseFloat(els.weight.value);
  const weightKg = weightUnit === 'kg' ? weight : weight / 2.20462;
  const resultEl = $('calories-result');
  if (!distKm || !isFinite(weightKg) || weightKg <= 0) {
    resultEl.hidden = true;
    return;
  }
  resultEl.hidden = false;
  $('res-calories').textContent = Math.round(weightKg * distKm * KCAL_PER_KG_KM).toLocaleString();
}

function addRow(tbody, cells) {
  const tr = document.createElement('tr');
  for (const text of cells) {
    const td = document.createElement('td');
    td.textContent = text;
    tr.appendChild(td);
  }
  tbody.appendChild(tr);
  return tr;
}

/* ============ UI wiring ============ */
function setActiveButton(group, btn) {
  group.querySelectorAll('.config-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
}

function updateSolvedBlocks() {
  for (const field of ['distance', 'time', 'pace']) {
    $(`block-${field}`).classList.toggle('solved', field === solveFor);
  }
}

function updateUnitLabels() {
  $('distance-unit-label').textContent = unit === 'km' ? 'km' : 'miles';
  $('pace-unit-label').textContent = unit === 'km' ? '/km' : '/mi';
  $('speed-unit-label').textContent = unit === 'km' ? 'km/h' : 'mph';
}

// Unit toggle — convert displayed values so the underlying quantities stay the same
document.querySelectorAll('#unit-group .config-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.unit === unit) return;
    const distKm = readDistanceKm();
    const paceSecKm = readPaceSecKm();
    unit = btn.dataset.unit;
    setActiveButton($('unit-group'), btn);
    updateUnitLabels();
    if (els.distance.value !== '') writeDistance(distKm);
    if (els.paceM.value !== '' || els.paceS.value !== '') writePace(paceSecKm);
    recalc();
  });
});

// Solve-for toggle
document.querySelectorAll('.solve-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    solveFor = btn.dataset.solve;
    document.querySelectorAll('.solve-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    updateSolvedBlocks();
    recalc();
  });
});

// Distance presets
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    writeDistance(parseFloat(btn.dataset.km));
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    recalc();
  });
});

// Clear preset highlight when the user types a custom distance
els.distance.addEventListener('input', () => {
  document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
});

// Weight unit toggle
document.querySelectorAll('#weight-unit-group .config-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    weightUnit = btn.dataset.wunit;
    setActiveButton($('weight-unit-group'), btn);
    recalc();
  });
});

// Speed input (treadmill style): typing a speed sets the pace fields, then recalculates
speedEl.addEventListener('input', () => {
  const v = parseFloat(speedEl.value);
  writePace(isFinite(v) && v > 0 ? 3600 / v / unitKm() : null);
  recalc();
});

// Live recalculation on any input
for (const el of Object.values(els)) {
  el.addEventListener('input', recalc);
}

// Theme toggle (light / dark) — persisted in localStorage
const themeToggle = $('theme-toggle');
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.querySelector('.theme-icon').textContent = theme === 'light' ? '☀️' : '🌙';
}
let savedTheme = 'dark';
try {
  savedTheme = localStorage.getItem('pacecalc-theme') || 'dark';
} catch (e) {
  /* localStorage unavailable (e.g. private mode) — fall back to dark */
}
applyTheme(savedTheme);
themeToggle.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  try {
    localStorage.setItem('pacecalc-theme', next);
  } catch (e) {
    /* ignore persistence failures */
  }
});

updateSolvedBlocks();
updateUnitLabels();
recalc();

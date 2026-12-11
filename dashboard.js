'use strict';
const model = new Warehouse.Conveyor();
const $ = id => document.getElementById(id);
let lastEvents = null;
function notice(text) { $('notice').textContent = text; }
function draw() {
  const s = model.snapshot();
  $('status').className = 'status ' + s.state.toLowerCase(); $('status').textContent = '● ' + s.state;
  $('total').textContent = s.total; $('queued').textContent = s.queue.length;
  $('rate').replaceChildren(document.createTextNode(s.throughput.toFixed(1) + ' '));
  const unit = document.createElement('em'); unit.textContent = '/ min'; $('rate').append(unit);
  $('alarm').textContent = s.fault ? s.fault.replaceAll('_', ' ') : 'None'; $('alarm').style.color = s.fault ? 'var(--red)' : '';
  $('scanner-status').textContent = s.scanner ? 'Scanner online' : 'Scanner offline';
  $('scan-light').setAttribute('fill', s.scanner ? '#52c9a0' : '#ff7970');
  $('infeed-light').setAttribute('fill', s.active ? '#52c9a0' : '#71838e');
  $('divert-light').setAttribute('fill', s.active?.diverted ? '#52c9a0' : '#71838e');
  $('lane-a').textContent = s.counts.A + ' parcels'; $('lane-b').textContent = s.counts.B + ' parcels'; $('lane-reject').textContent = s.counts.REJECT + ' parcels';
  $('parcel').setAttribute('visibility', s.active ? 'visible' : 'hidden');
  if (s.active) {
    const p = s.active; let x, y;
    if (p.position <= 75) { x = 48 + 486 * p.position / 75; y = 143; }
    else { const f = (p.position - 75) / 25; x = 534 + 172 * f; const endY = p.route === 'A' ? 62 : p.route === 'B' ? 143 : 224; y = 143 + (endY - 143) * Math.min(1, f * 172 / 90); }
    $('parcel').setAttribute('transform', `translate(${x} ${y})`); $('parcel-id').textContent = p.id;
    $('parcel-caption').textContent = `${p.id} · ${p.scanned ? 'Destination ' + p.route : 'Awaiting scan'} · ${Math.round(p.position)}%`;
  } else $('parcel-caption').textContent = 'No parcel on conveyor';
  $('start').disabled = s.state === 'RUNNING' || !!s.fault; $('stop').disabled = s.state !== 'RUNNING'; $('recover').disabled = !s.fault;
  $('jam').disabled = !!s.fault; $('sensor').disabled = !!s.fault; $('emergency').disabled = s.fault === 'EMERGENCY_STOP'; $('add').disabled = s.queue.length >= 30;
  $('auto').checked = s.autoFeed; $('speed').value = String(s.speed);
  const key = s.queue.map(p => p.id).join(',');
  if ($('queue-items').dataset.key !== key) {
    $('queue-items').dataset.key = key; $('queue-items').replaceChildren();
    if (!s.queue.length) $('queue-items').textContent = 'No parcels waiting';
    for (const p of s.queue) { const chip = document.createElement('span'); chip.className = 'parcel-chip'; chip.textContent = `${p.id} · ${p.barcode}`; $('queue-items').append(chip); }
  }
  if (lastEvents !== s.events[0]) {
    lastEvents = s.events[0]; const rows = document.createDocumentFragment();
    for (const event of s.events) { const tr = document.createElement('tr'); for (const value of [new Date(event.time).toLocaleTimeString(), event.topic, event.message]) { const td = document.createElement('td'); td.textContent = value; tr.append(td); } rows.append(tr); }
    $('events').replaceChildren(rows);
  }
}
function act(id, fn, message) { $(id).addEventListener('click', () => { const result = fn(); if (result !== false) notice(message); draw(); }); }
act('start', () => model.start(), 'Conveyor running.');
act('stop', () => model.stop(), 'Conveyor stopped.');
act('add', () => model.enqueue($('destination').value), 'Parcel added to infeed.');
act('jam', () => model.trip('JAM'), 'Jam detected. Clear the fault before restarting.');
act('sensor', () => model.trip('SENSOR_FAILURE'), 'Scanner offline. Clear the fault before restarting.');
act('emergency', () => model.trip('EMERGENCY_STOP'), 'Emergency stop active. Clear the fault before restarting.');
act('recover', () => model.recover(), 'Fault cleared. Press Start to resume.');
act('reset', () => model.reset(), 'Simulation reset.');
$('auto').addEventListener('change', e => { model.setAutoFeed(e.target.checked); draw(); });
$('speed').addEventListener('change', e => { model.setSpeed(Number(e.target.value)); draw(); });
$('export').addEventListener('click', () => {
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  const csv = ['time,topic,message', ...model.snapshot().events.slice().reverse().map(e => [e.time, e.topic, e.message].map(quote).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'conveyor-events.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
});
let previous = performance.now();
setInterval(() => { const now = performance.now(); model.tick(Math.min((now - previous) / 1000, 0.25)); previous = now; draw(); }, 80);
draw();

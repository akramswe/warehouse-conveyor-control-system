const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Conveyor, MessageBus } = require('../simulator.js');
function advance(model, seconds) { for (let i = 0; i < seconds * 20; i++) model.tick(0.05); }
test('routes valid and invalid barcodes to the correct lanes', () => {
  const c = new Conveyor(); ['A', 'B', 'UNKNOWN'].forEach(d => c.enqueue(d)); c.start(); advance(c, 25);
  assert.deepEqual(c.snapshot().counts, { A: 1, B: 1, REJECT: 1 });
  assert.equal(c.snapshot().total, 3); assert.equal(c.snapshot().active, null);
});
test('jam stops movement and recovery requires manual restart', () => {
  const c = new Conveyor(); c.enqueue('A'); c.start(); advance(c, 2); c.trip('JAM');
  const position = c.snapshot().active.position; advance(c, 5); assert.equal(c.snapshot().active.position, position);
  assert.equal(c.start(), false); c.recover(); advance(c, 2); assert.equal(c.snapshot().state, 'STOPPED');
  assert.equal(c.snapshot().active.position, position); c.start(); advance(c, 8); assert.equal(c.snapshot().counts.A, 1);
});
test('sensor fault can be cleared; emergency stop remains latched', () => {
  const c = new Conveyor(); c.start(); c.trip('SENSOR_FAILURE'); assert.equal(c.snapshot().scanner, false);
  c.trip('EMERGENCY_STOP'); assert.equal(c.start(), false); c.recover(); assert.equal(c.snapshot().scanner, true);
  assert.equal(c.snapshot().state, 'STOPPED');
});
test('manual stop preserves parcel position', () => {
  const c = new Conveyor(); c.enqueue('B'); c.start(); advance(c, 3); c.stop();
  const p = c.snapshot().active.position; advance(c, 3); assert.equal(c.snapshot().active.position, p);
  c.start(); advance(c, 6); assert.equal(c.snapshot().counts.B, 1);
});
test('queue capacity and input validation', () => {
  const c = new Conveyor(); assert.equal(c.enqueue('X'), false); for (let i = 0; i < 30; i++) assert.equal(c.enqueue('A'), true);
  assert.equal(c.enqueue('B'), false); assert.equal(c.snapshot().queue.length, 30);
});
test('publishes the expected event sequence', () => {
  const bus = new MessageBus(), topics = []; const unsub = bus.subscribe('#', t => topics.push(t));
  const c = new Conveyor(bus); c.enqueue('B'); c.start(); advance(c, 9); unsub();
  assert.deepEqual(topics.slice(-4), ['wcs/sensor/infeed', 'wcs/scanner/read', 'wcs/diverter/route', 'wcs/sensor/exit']);
  c.stop(); assert.equal(topics.at(-1), 'wcs/sensor/exit');
});
test('automatic infeed and speed controls', () => {
  const c = new Conveyor(); c.setSpeed(2); c.setAutoFeed(true); c.start(); advance(c, 21); assert.equal(c.snapshot().total, 5);
  assert.equal(c.snapshot().counts.REJECT, 1); c.reset(); assert.equal(c.snapshot().total, 0); assert.equal(c.snapshot().autoFeed, false);
});
test('snapshot does not expose mutable parcel or count objects', () => {
  const c = new Conveyor(); c.enqueue('A'); const s = c.snapshot(); s.queue[0].barcode = 'B'; s.counts.A = 999;
  assert.equal(c.snapshot().queue[0].barcode, 'A-P001'); assert.equal(c.snapshot().counts.A, 0);
});

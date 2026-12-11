/* The conveyor model is independent of the dashboard so it can be tested directly. */
(function (root) {
  'use strict';
  class MessageBus {
    constructor() { this.listeners = new Map(); }
    subscribe(topic, listener) {
      const listeners = this.listeners.get(topic) || [];
      listeners.push(listener); this.listeners.set(topic, listeners);
      return () => this.listeners.set(topic, listeners.filter(fn => fn !== listener));
    }
    publish(topic, payload) {
      for (const listener of [...(this.listeners.get(topic) || []), ...(this.listeners.get('#') || [])]) {
        listener(topic, payload);
      }
    }
  }
  class Conveyor {
    constructor(bus = new MessageBus()) { this.bus = bus; this.reset(); }
    reset() {
      this.state = 'STOPPED'; this.fault = null; this.queue = []; this.active = null;
      this.counts = { A: 0, B: 0, REJECT: 0 }; this.nextId = 1; this.elapsed = 0;
      this.speed = 1; this.events = []; this.scanner = true; this.autoFeed = false;
      this.emit('wcs/system/state', 'System reset. Ready to start.');
    }
    emit(topic, message, data = {}) {
      const event = { time: new Date().toISOString(), topic, message, ...data };
      this.events.unshift(event); this.events.length = Math.min(this.events.length, 200);
      this.bus.publish(topic, event);
    }
    enqueue(destination) {
      if (!['A', 'B', 'UNKNOWN'].includes(destination)) return false;
      if (this.queue.length >= 30) return false;
      const id = 'P' + String(this.nextId++).padStart(3, '0');
      const parcel = { id, barcode: destination === 'UNKNOWN' ? 'INVALID' : `${destination}-${id}`, position: 0, route: null, scanned: false, diverted: false };
      this.queue.push(parcel);
      this.emit('wcs/infeed/queued', `${id} queued`, { parcelId: id, barcode: parcel.barcode });
      return true;
    }
    start() {
      if (this.fault || this.state === 'RUNNING') return false;
      this.state = 'RUNNING'; this.emit('wcs/motor/state', 'Conveyor started'); return true;
    }
    stop() {
      if (this.state !== 'RUNNING') return false;
      this.state = 'STOPPED'; this.emit('wcs/motor/state', 'Conveyor stopped'); return true;
    }
    trip(kind) {
      if (!['JAM', 'SENSOR_FAILURE', 'EMERGENCY_STOP'].includes(kind)) return false;
      if (this.fault && kind !== 'EMERGENCY_STOP') return false;
      this.fault = kind; this.state = 'FAULT';
      if (kind === 'SENSOR_FAILURE') this.scanner = false;
      this.emit('wcs/alarm/raised', kind.replaceAll('_', ' ') + ' — motor stopped', { fault: kind });
      return true;
    }
    recover() {
      if (!this.fault) return false;
      const fault = this.fault; this.fault = null; this.scanner = true; this.state = 'STOPPED';
      this.emit('wcs/alarm/cleared', 'Fault cleared. Manual start required.', { fault }); return true;
    }
    setSpeed(speed) { if ([0.5, 1, 2].includes(speed)) this.speed = speed; }
    setAutoFeed(enabled) { this.autoFeed = Boolean(enabled); }
    tick(seconds) {
      if (this.state !== 'RUNNING' || !Number.isFinite(seconds) || seconds <= 0) return;
      // Small steps keep sensor crossings consistent even at higher speeds.
      let remaining = Math.min(seconds, 5);
      while (remaining > 0.000001 && this.state === 'RUNNING') {
        const dt = Math.min(remaining, 0.05); remaining -= dt; this.elapsed += dt;
        if (!this.active && this.autoFeed && this.queue.length === 0) this.enqueue(this.nextId % 5 === 0 ? 'UNKNOWN' : this.nextId % 2 ? 'A' : 'B');
        if (!this.active && this.queue.length) {
          this.active = this.queue.shift();
          this.emit('wcs/sensor/infeed', `${this.active.id} entered conveyor`, { parcelId: this.active.id });
        }
        if (!this.active) continue;
        const p = this.active; p.position = Math.min(100, p.position + 12.5 * dt * this.speed);
        if (p.position >= 35 && !p.scanned) {
          if (!this.scanner) { this.trip('SENSOR_FAILURE'); break; }
          p.scanned = true; p.route = p.barcode.startsWith('A-') ? 'A' : p.barcode.startsWith('B-') ? 'B' : 'REJECT';
          this.emit('wcs/scanner/read', `${p.id}: ${p.barcode} → ${p.route}`, { parcelId: p.id, route: p.route });
        }
        if (p.position >= 75 && !p.diverted) {
          p.diverted = true; this.emit('wcs/diverter/route', `${p.id} routed to ${p.route}`, { parcelId: p.id, route: p.route });
        }
        if (p.position >= 100) {
          this.counts[p.route]++; this.emit('wcs/sensor/exit', `${p.id} arrived at ${p.route}`, { parcelId: p.id, route: p.route }); this.active = null;
        }
      }
    }
    snapshot() {
      const total = Object.values(this.counts).reduce((a, b) => a + b, 0);
      return { state: this.state, fault: this.fault, queue: this.queue.map(p => ({ ...p })), active: this.active ? { ...this.active } : null,
        counts: { ...this.counts }, total, elapsed: this.elapsed, throughput: this.elapsed ? total * 60 / this.elapsed : 0,
        speed: this.speed, scanner: this.scanner, autoFeed: this.autoFeed, events: this.events.slice() };
    }
  }
  const api = { Conveyor, MessageBus };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Warehouse = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

package com.washim.conveyor;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** A single-line conveyor model. All operations share one lock. */
public class Conveyor {
    public enum State { STOPPED, RUNNING, FAULT }
    public enum Destination { A, B, UNKNOWN }
    public enum Route { A, B, REJECT }
    public enum Fault { JAM, SENSOR_FAILURE, EMERGENCY_STOP }
    public record Event(Instant time, String topic, String message) {}
    public record ParcelView(String id, String barcode, double position, Route route) {}
    public record Snapshot(State state, Fault fault, boolean scannerOnline, int queued,
                           ParcelView active, Map<Route, Integer> counts, List<Event> events) {}
    private static class Parcel {
        final String id, barcode;
        double position;
        Route route;
        boolean diverted;
        Parcel(String id, Destination destination) {
            this.id = id;
            barcode = destination == Destination.UNKNOWN ? "INVALID" : destination + "-" + id;
        }
        ParcelView view() { return new ParcelView(id, barcode, position, route); }
    }
    private final ArrayDeque<Parcel> queue = new ArrayDeque<>();
    private final ArrayDeque<Event> events = new ArrayDeque<>();
    private final Map<Route, Integer> counts = new LinkedHashMap<>();
    private State state;
    private Fault fault;
    private boolean scannerOnline;
    private Parcel active;
    private int nextId;

    public Conveyor() { reset(); }
    public synchronized void reset() {
        queue.clear(); events.clear(); counts.clear();
        for (Route route : Route.values()) counts.put(route, 0);
        state = State.STOPPED; fault = null; scannerOnline = true; active = null; nextId = 1;
        emit("wcs/system/state", "System reset. Ready to start.");
    }
    public synchronized boolean enqueue(Destination destination) {
        if (destination == null || queue.size() >= 30) return false;
        Parcel p = new Parcel("P%03d".formatted(nextId++), destination);
        queue.add(p); emit("wcs/infeed/queued", p.id + " queued"); return true;
    }
    public synchronized boolean start() {
        if (fault != null || state == State.RUNNING) return false;
        state = State.RUNNING; emit("wcs/motor/state", "Conveyor started"); return true;
    }
    public synchronized boolean stop() {
        if (state != State.RUNNING) return false;
        state = State.STOPPED; emit("wcs/motor/state", "Conveyor stopped"); return true;
    }
    public synchronized boolean trip(Fault kind) {
        if (kind == null || (fault != null && kind != Fault.EMERGENCY_STOP)) return false;
        fault = kind; state = State.FAULT;
        if (kind == Fault.SENSOR_FAILURE) scannerOnline = false;
        emit("wcs/alarm/raised", kind + " - motor stopped"); return true;
    }
    public synchronized boolean recover() {
        if (fault == null) return false;
        fault = null; scannerOnline = true; state = State.STOPPED;
        emit("wcs/alarm/cleared", "Fault cleared. Manual start required."); return true;
    }
    public synchronized void tick(double seconds) {
        if (!Double.isFinite(seconds) || seconds <= 0 || state != State.RUNNING) return;
        double remaining = Math.min(seconds, 5);
        while (remaining > 0.000001 && state == State.RUNNING) {
            double dt = Math.min(remaining, 0.05); remaining -= dt;
            if (active == null) {
                active = queue.poll();
                if (active == null) return;
                emit("wcs/sensor/infeed", active.id + " entered conveyor");
            }
            active.position = Math.min(100, active.position + 12.5 * dt);
            if (active.position >= 35 && active.route == null) {
                if (!scannerOnline) { trip(Fault.SENSOR_FAILURE); return; }
                active.route = active.barcode.startsWith("A-") ? Route.A : active.barcode.startsWith("B-") ? Route.B : Route.REJECT;
                emit("wcs/scanner/read", active.id + " -> " + active.route);
            }
            if (active.position >= 75 && !active.diverted) {
                active.diverted = true; emit("wcs/diverter/route", active.id + " routed to " + active.route);
            }
            if (active.position >= 100) {
                counts.merge(active.route, 1, Integer::sum);
                emit("wcs/sensor/exit", active.id + " arrived at " + active.route); active = null;
            }
        }
    }
    public synchronized Snapshot snapshot() {
        return new Snapshot(state, fault, scannerOnline, queue.size(), active == null ? null : active.view(),
                Map.copyOf(counts), List.copyOf(new ArrayList<>(events)));
    }
    private void emit(String topic, String message) {
        events.addFirst(new Event(Instant.now(), topic, message));
        if (events.size() > 200) events.removeLast();
    }
}

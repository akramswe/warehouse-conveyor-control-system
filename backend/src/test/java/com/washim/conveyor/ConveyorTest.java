package com.washim.conveyor;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ConveyorTest {
    private void advance(Conveyor c, int seconds) { for (int i = 0; i < seconds * 20; i++) c.tick(0.05); }
    @Test void routesParcels() {
        Conveyor c = new Conveyor();
        for (var destination : Conveyor.Destination.values()) assertTrue(c.enqueue(destination));
        c.start(); advance(c, 25);
        for (var route : Conveyor.Route.values()) assertEquals(1, c.snapshot().counts().get(route));
    }
    @Test void faultStopsMovementAndNeedsManualRestart() {
        Conveyor c = new Conveyor(); c.enqueue(Conveyor.Destination.A); c.start(); advance(c, 2);
        c.trip(Conveyor.Fault.JAM); double position = c.snapshot().active().position();
        advance(c, 5); assertEquals(position, c.snapshot().active().position()); assertFalse(c.start());
        c.recover(); assertEquals(Conveyor.State.STOPPED, c.snapshot().state()); advance(c, 2);
        assertEquals(position, c.snapshot().active().position()); c.start(); advance(c, 8);
        assertEquals(1, c.snapshot().counts().get(Conveyor.Route.A));
    }
    @Test void queueHasLimit() {
        Conveyor c = new Conveyor(); for (int i = 0; i < 30; i++) assertTrue(c.enqueue(Conveyor.Destination.B));
        assertFalse(c.enqueue(Conveyor.Destination.A)); assertFalse(c.enqueue(null));
    }
    @Test void emergencyStopLatches() {
        Conveyor c = new Conveyor(); c.start(); c.trip(Conveyor.Fault.SENSOR_FAILURE);
        assertFalse(c.snapshot().scannerOnline()); c.trip(Conveyor.Fault.EMERGENCY_STOP);
        assertFalse(c.start()); c.recover(); assertTrue(c.snapshot().scannerOnline());
        assertEquals(Conveyor.State.STOPPED, c.snapshot().state());
    }
}

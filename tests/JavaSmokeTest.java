import com.washim.conveyor.Conveyor;

/** Run with only a JDK: no Maven or external libraries are required. */
public class JavaSmokeTest {
    private static void check(boolean value, String message) { if (!value) throw new AssertionError(message); }
    private static void advance(Conveyor c, int seconds) { for (int i = 0; i < seconds * 20; i++) c.tick(0.05); }
    public static void main(String[] args) {
        Conveyor c = new Conveyor();
        for (var destination : Conveyor.Destination.values()) check(c.enqueue(destination), "enqueue");
        c.start(); advance(c, 2); c.trip(Conveyor.Fault.JAM); double position = c.snapshot().active().position();
        advance(c, 5); check(c.snapshot().active().position() == position, "jam stops movement");
        check(!c.start(), "fault blocks start"); c.recover(); advance(c, 2);
        check(c.snapshot().state() == Conveyor.State.STOPPED, "manual restart needed");
        c.start(); advance(c, 25);
        for (var route : Conveyor.Route.values()) check(c.snapshot().counts().get(route) == 1, "routing " + route);
        c.trip(Conveyor.Fault.SENSOR_FAILURE); check(!c.snapshot().scannerOnline(), "scanner failure");
        c.trip(Conveyor.Fault.EMERGENCY_STOP); check(!c.start(), "emergency stop"); c.recover();
        check(c.snapshot().scannerOnline(), "scanner recovered");
        c.reset(); for (int i = 0; i < 30; i++) check(c.enqueue(Conveyor.Destination.A), "queue capacity");
        check(!c.enqueue(Conveyor.Destination.B), "queue limit");
        System.out.println("Java conveyor smoke test passed.");
    }
}

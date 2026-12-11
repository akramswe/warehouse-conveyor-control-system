package com.washim.conveyor;

import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/conveyor")
public class ConveyorController {
    private final Conveyor conveyor;
    public ConveyorController(Conveyor conveyor) { this.conveyor = conveyor; }
    @Scheduled(fixedRate = 100) public void update() { conveyor.tick(0.1); }
    @GetMapping public Conveyor.Snapshot status() { return conveyor.snapshot(); }
    @PostMapping("/parcels") public Conveyor.Snapshot enqueue(@RequestBody ParcelRequest request) {
        if (request.destination() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Destination is required");
        return result(conveyor.enqueue(request.destination()));
    }
    @PostMapping("/start") public Conveyor.Snapshot start() { return result(conveyor.start()); }
    @PostMapping("/stop") public Conveyor.Snapshot stop() { return result(conveyor.stop()); }
    @PostMapping("/fault") public Conveyor.Snapshot fault(@RequestBody FaultRequest request) {
        if (request.kind() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fault kind is required");
        return result(conveyor.trip(request.kind()));
    }
    @PostMapping("/recover") public Conveyor.Snapshot recover() { return result(conveyor.recover()); }
    @PostMapping("/reset") public Conveyor.Snapshot reset() { conveyor.reset(); return status(); }
    private Conveyor.Snapshot result(boolean accepted) {
        if (!accepted) throw new ResponseStatusException(HttpStatus.CONFLICT, "Operation not permitted in current state");
        return status();
    }
    public record ParcelRequest(Conveyor.Destination destination) {}
    public record FaultRequest(Conveyor.Fault kind) {}
}

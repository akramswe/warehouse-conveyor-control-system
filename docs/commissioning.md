# Commissioning checklist — simulated conveyor

Use this checklist to practise a small acceptance test. Record the observed results on your own test run; these are expected behaviours, not a signed commissioning record.

## Preparation

- Open `index.html` in a modern browser.
- Reset the simulation. Check that the status is STOPPED and all counters are zero.
- Confirm the scanner status is online and no alarm is active.
- Keep automatic infeed disabled for individual tests unless specified.

| Test | Steps | Expected result |
| --- | --- | --- |
| C01 — valid route A | Add Storage A, start, wait until exit | Storage A count increases by one |
| C02 — valid route B | Add Storage B while running | Storage B count increases by one |
| C03 — invalid barcode | Add Invalid barcode | Reject count increases by one |
| C04 — normal stop | Add a parcel, stop while it moves, wait | Position remains unchanged; start resumes movement |
| C05 — jam | Inject jam while moving | FAULT status, movement stops; Start disabled |
| C06 — jam recovery | Clear fault, wait, then start | Remains STOPPED until Start; parcel continues |
| C07 — sensor failure | Inject Sensor failure | Scanner offline, motor stopped; clear restores scanner |
| C08 — emergency stop | Click Emergency stop while running | Latched FAULT; explicit clear and manual start required |
| C09 — queue limit | Stop line and add 30 parcels | Queue reaches 30; Add parcel disabled |
| C10 — automatic feed | Reset, enable automatic infeed, speed 2×, start | Parcels generated continuously; every fifth sent to reject |
| C11 — diagnostic export | Export CSV after a test | File contains timestamp, topic and event in chronological order |
| C12 — reset | Click Reset simulation | All counters and queue cleared; status STOPPED |

## Investigating a failed test

Start with the event log. A normal route has an infeed event, a scanner read, a diverter event and an exit event in that order. Check the barcode and compare the selected route with the destination counter. For a fault, confirm that no additional exit event appears while the line is stopped. After clearing the alarm, verify that a motor-start event occurs before movement resumes.

Record the test ID, browser version, steps, observed result and any exported event log. Fix the issue and repeat the same test. This checklist covers the software model only; physical machinery requires its own engineering and safety procedures.

# Warehouse Conveyor Control System

A small warehouse control simulator maintained by Washim. It models how a parcel moves from an infeed queue to a barcode reader, through a diverter and into one of three discharge lanes. The dashboard also provides a way to practise diagnosing faults and restarting the line.

## Run the demo

Open `index.html` in a browser. Keep `styles.css`, `simulator.js` and `dashboard.js` in the same folder. There are no external scripts, fonts, services or installation steps. The demo also works offline.

To try it:

1. Select Storage A, Storage B or Invalid barcode and click **Add parcel**.
2. Press **Start**. The parcel moves, gets scanned and is routed to its destination.
3. Enable automatic infeed to see a continuous series of parcels. Every fifth generated parcel has an invalid barcode.
4. Simulate a jam or sensor failure while a parcel is moving. The conveyor stops and the alarm remains active.
5. Click **Clear fault**, then **Start** to continue. Clearing an alarm alone does not restart the conveyor.
6. Export the event log as a CSV if you want to inspect a test run.

## Publish on GitHub Pages

Create a public repository named `warehouse-conveyor-control-system` and upload the contents of this folder (not the enclosing folder). In the repository settings, go to **Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`, then save. Once published, the expected URL is:

`https://akramswe.github.io/warehouse-conveyor-control-system/`

This URL is a proposed address until Pages is enabled. The `.nojekyll` file lets Pages serve the static files directly. The browser does not need the Java backend.

## Design

The conveyor processes one parcel at a time. The queue holds up to 30 waiting parcels. A barcode starting with `A-` or `B-` determines the destination. Invalid barcodes are sent to the reject lane. At 1× speed a parcel takes about eight running seconds to complete its journey.

```text
Infeed queue -> Barcode reader -> Diverter -> Storage A
                                     |-----> Storage B
                                     |-----> Reject lane
```

The JavaScript model keeps the control rules separate from the dashboard. It uses a small in-memory publish/subscribe bus to distribute events. The topic names resemble MQTT topics, but no MQTT protocol, broker or network connection is implemented. For example:

| Topic | Meaning |
| --- | --- |
| `wcs/infeed/queued` | Parcel added to the waiting queue |
| `wcs/sensor/infeed` | Parcel enters the belt |
| `wcs/scanner/read` | Barcode read and destination chosen |
| `wcs/diverter/route` | Parcel reaches the diverter |
| `wcs/sensor/exit` | Parcel reaches its discharge lane |
| `wcs/alarm/raised` | A fault stops the line |
| `wcs/alarm/cleared` | Fault cleared; restart is still required |

There are three machine states: `STOPPED`, `RUNNING` and `FAULT`. A normal stop preserves the parcel position. A fault latches until cleared. Both recovery and reset leave the machine stopped. The most recent 200 events are held in memory; refreshing the page starts a new session. Export CSV to keep a record of the current run. Throughput is calculated using elapsed simulated running time, including idle running time.

## Optional Java backend

The `backend/` directory contains a separate Java 17 implementation of the main conveyor rules and a Spring Boot REST API. It is an optional exercise for backend development, not a requirement for the browser demo. It does not drive the browser animation, and it has no database, real MQTT connection or WebSocket server. The Java model uses fixed normal speed and manual infeed.

If Java 17+ and Maven are available, run:

```bash
cd backend
mvn test
mvn spring-boot:run
```

The API listens on `127.0.0.1:8080`. Example commands:

```bash
curl http://localhost:8080/api/conveyor
curl -X POST http://localhost:8080/api/conveyor/parcels -H 'Content-Type: application/json' -d '{"destination":"A"}'
curl -X POST http://localhost:8080/api/conveyor/start
curl -X POST http://localhost:8080/api/conveyor/fault -H 'Content-Type: application/json' -d '{"kind":"JAM"}'
curl -X POST http://localhost:8080/api/conveyor/recover
curl -X POST http://localhost:8080/api/conveyor/start
```

Other POST endpoints are `/stop` and `/reset`, relative to `/api/conveyor`. Accepted destinations are `A`, `B` and `UNKNOWN`; fault kinds are `JAM`, `SENSOR_FAILURE` and `EMERGENCY_STOP`. A disallowed state transition returns HTTP 409. This is a local demonstration API without authentication, not a public deployment.

## Tests

The browser version can be used without installing development tools. For automated tests, Node.js 18+ is optional:

```bash
node --test tests/simulator.test.js
```

To test the Java control model without downloading Maven dependencies (JDK 17+ required):

```bash
mkdir -p build
javac --release 17 -d build backend/src/main/java/com/washim/conveyor/Conveyor.java tests/JavaSmokeTest.java
java -cp build JavaSmokeTest
```

The GitHub Actions workflow runs the JavaScript tests and the Maven test suite. See [commissioning checklist](docs/commissioning.md) for manual scenarios.

## Project structure

```text
index.html          Dashboard
styles.css          Layout and visual design
simulator.js        Conveyor state, routing and event bus
dashboard.js        Browser controls and rendering
backend/            Optional Java model and Spring Boot API
tests/              JavaScript tests and standalone Java smoke test
docs/               Commissioning scenarios
.github/workflows/  Continuous integration
```

## Scope and limitations

This is an educational software simulation, not a PLC, safety-rated control system or physical commissioning project. Faults and sensors are virtual. There is no collision physics, equipment integration, durable database or network MQTT implementation. The simple model makes it easier to follow the state transitions and test recovery behaviour.

Maintainer: **Washim** · [GitHub](https://github.com/akramswe) · [Portfolio](https://akramswe.github.io/)

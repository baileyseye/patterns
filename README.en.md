# patterns · baileyes/eyes

[Русский](README.md) · **[English](README.en.md)**

<p align="left">
  <a href="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml"><img src="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License: AGPL-3.0">
  <img src="https://img.shields.io/badge/Java-8%2B-orange?logo=openjdk&logoColor=white" alt="Java 8+">
  <img src="https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github" alt="Demo">
</p>

An interactive visualization of Java Spring Boot patterns and techniques: the essence, UML structure, live JS demos, and Java code from the `baileyes/eyes` repository.

---

## What's inside

| Section | Description |
|---------|-------------|
| **21 cards** | 8 GoF cards (9 patterns: Factory Method and Abstract Factory share one card), 4 integration and data cards, 9 reliability and platform cards |
| **3 shelves** | Classic GoF · Integration and data · Reliability and platform |
| **202 Java files** | 21 example folders; 106 snippets in the UI are synchronized with the files |
| **0 bundlers** | The frontend is vanilla HTML/CSS/JS: a core, an index, and pattern modules loaded on demand; the site includes a 1×1 Scarf analytics pixel |

GoF patterns, integration architectures, and Spring/Kafka mechanisms live on separate shelves. The "Reliability and platform" cards explicitly state that these are infrastructure solutions, not GoF patterns.

---

## Quick start

```bash
# Build the visualization
./gradlew build

# Run (embedded Tomcat)
java -jar build/libs/patterns-visualization-0.0.1-SNAPSHOT.jar

# Open
http://localhost:8080
```

The frontend is static and lives in `src/main/resources/static/`. No build is needed to edit the UI: open `src/main/resources/static/index.html` in a browser or serve that folder with any static server. Maven alternative: `mvn spring-boot:run`.

---

## Deploying to GitHub Pages

The frontend makes no requests to the backend: every demo runs in the browser. On a push to `master`, the workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) copies `src/main/resources/static/` together with `patterns/`, `pattern-index.js`, `robots.txt`, and `sitemap.xml` to GitHub Pages.

1. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `master` or run it manually: **Actions → Deploy frontend to GitHub Pages → Run workflow**.
3. The site will be available at `https://baileyseye.github.io/patterns/`.

---

## How the examples are organized

The folders `factory/`, `strategy/`, `kafka-starter/`, and the other 18 are reference examples, not Gradle modules. The root build produces only the visualization:

```
src/main/java/baileyes/eyes/patterns/PatternsVisualizationApplication.java
src/main/resources/static/...
```

`settings.gradle` includes only the root project `patterns-visualization`, and the root `build.gradle` and `pom.xml` declare only `spring-boot-starter-web`. To compile the examples you need Lombok, Spring Data JPA, Spring Kafka, OpenFeign, Resilience4j, Apache Avro, PostgreSQL JDBC, and other libraries; the root build does not have these dependencies.

What is done to stay honest:

- The example sources are written for Java 8 syntax and APIs: `javax.*` instead of `jakarta.*`, no `var`, `List.of`, or `Stream.toList()`.
- Snippets in the cards are not copied by hand; they are synchronized from files with `node tools/sync-snippets.js`. Package labels in the code panels match the real files.
- Browser demos are a JS simulation of the logic and do not run Java code.
- `AgreementFacade` in API Composition handles a failing source with `handle`: the failed service returns an empty list, and the remaining data is returned as a partial result.
- `cqrs/k8s/` contains Service manifests and a README describing the StatefulSet scheme; there is no separate StatefulSet manifest.
- `kafka-starter` uses Apache Avro without Confluent Schema Registry: the config has a `schema.registry.url` property, but serialization is custom.

---

## Patterns and techniques

### Classic GoF

| # | Name | Folder | Description |
|---|------|--------|-------------|
| 01 | **Factory Method + Abstract Factory** | `factory/` | Two creational patterns in one card: `ToyFactory.someOperation()` + `PetToyFactory`, products `PetToy`, `BallToy`, `RopeToy`, `CatToy`, `DogToy` |
| 02 | **Adapter** | `adapter/` | `ToyAdapter` and `RoboToyAdapter` adapt incompatible legacy APIs (`OldCatToy.playOldToy`, `RoboCatToy.start`) to the `NewCatToy.play()` contract without changing the client or legacy classes |
| 03 | **Bridge** | `bridge/` | Two independent hierarchies: `Animal` and `AnimalBehavior`; `BridgeService` depends only on `List<Animal>`, implementations are wired with `@Qualifier` |
| 04 | **Decorator** | `decorator/` | A tower of `BaseServiceDecorator` with `First/Second/ThirdDecorator` is assembled at runtime without 2^N subclasses; the demo compares it with Proxy |
| 05 | **Facade** | `facade/` | The single entry point `AsyncService.executeAsyncTasks()` hides `SubsystemA` and `SubsystemB` and their `thenCombine` composition; parallel execution is an implementation detail of this example |
| 06 | **Strategy** | `strategy/` | `Map<Animals, AnimalStrategy>` inside `AnimalContext` instead of `switch`: a new strategy is a new class |
| 07 | **State** | `state/` | A document lifecycle with five states; transitions live in the `DocumentState` enum, and `Document` delegates the call to the current state |
| 08 | **Chain of Responsibility** | `chains/` | `ChainManager` runs `ProcessDataDto` through `List<ChainPart>` ordered by `@Order`; a separate chain variant is selected by `@ConditionalOnProperty(chain.mode)` |

### Integration and data

| # | Name | Folder | Description |
|---|------|--------|-------------|
| 09 | **API Composition (BFF)** | `api-composition/` | `CompositeController` → `AgreementFacade`: parallel Feign calls, DTO aggregation into `Map<String, List<CommonDto>>`, partial result when a source fails |
| 10 | **Transactional Outbox** | `transactional-outbox/` | `OrderService.createOrder()` writes `orders` and `outbox_event` in one transaction; `OutboxRelay` publishes events to Kafka and marks them `PUBLISHED`, at-least-once delivery |
| 11 | **Transactional Inbox** | `transactional-inbox/` | `@KafkaListener` + `inbox_message` with the `messageId` primary key: a duplicate is rejected by the unique key, inbox and projection are committed in one transaction |
| 12 | **CQRS + Read/Write Splitting** | `cqrs/` | `@Transactional` goes to the primary, `@Transactional(readOnly = true)` goes to replicas via `ReadWriteRoutingDataSource`; replication lag, read-your-writes, and primary failover are shown |

### Reliability and platform

| # | Name | Folder | Description |
|---|------|--------|-------------|
| 13 | **Rate Limiter** | `rate-limiter/` | Token bucket per key (user, IP, tenant): burst, refill, `429 + Retry-After`; in-memory variant and atomic Redis Lua |
| 14 | **Backpressure** | `backpressure/` | Bounded queue and `ThreadPoolExecutor` with rejection policies: Abort → 429/503, CallerRuns, DiscardOldest, Discard |
| 15 | **Retry + Jitter** | `retry-jitter/` | Custom `RetryExecutor` and `@Retryable`: exponential backoff with full jitter against retry storms; only idempotent operations are retried |
| 16 | **Retry Topic** | `retry-topic/` | `@RetryableTopic`: non-blocking retries via `orders-retry-0/1/2`, then `orders.DLT`; the main consumer keeps working |
| 17 | **Dead Letter Topic** | `dead-letter-topic/` | `DefaultErrorHandler` + `DeadLetterPublishingRecoverer`: a poison message goes to `orders.DLT` for analysis and replay back to the main topic |
| 18 | **Circuit Breaker** | `circuit-breaker/` | `CircuitBreakerAspect` wraps service methods in `defaultCircuitBreaker`; if the service already has a `CircuitBreaker` field, the aspect hands control over to it. Built on Resilience4j |
| 19 | **Global Exception Handler** | `exceptionhandler/` | `@RestControllerAdvice` + `@ExceptionHandler`: a single `ErrorResponse` JSON, `@Order(Integer.MIN_VALUE)` for conflicting handlers, suppressed exceptions without changing the status |
| 20 | **Logger Starter** | `logger-starter/` | `AspectLogger` intercepts `..controller..*` and `..service..*`, colors lines by HTTP method and call type; configured via auto-configuration |
| 21 | **Kafka Starter** | `kafka-starter/` | Four scenarios in one card: acks and `min.insync.replicas`, partitions vs consumer group, broadcast via a unique group, `OrderEventConsumerOld/New` versions |

---

## Screenshots

### Home page: three shelves and honest counters

![Home page](docs/screenshots/01-overview.png)

### Chain of Responsibility: interactive demo

`ChainManager → FirstChainPart → SecondChainPart → Result`: order is defined by `@Order`, and below the pipeline you can see a snapshot of `ProcessDataDto` after each link. The second frame shows chain variant selection via `@ConditionalOnProperty`.

![Chain of Responsibility demo](docs/screenshots/02-chains-demo.png)

### Chain of Responsibility: Java code

File tabs are synchronized with real sources: `package`, imports, and Javadoc match the files in `chains/`.

![Chain of Responsibility Java code](docs/screenshots/03-chains-code.png)

### Kafka Starter: ACKs, ISR, and failures

The first demo frame: `acks` and `min.insync.replicas`, broker failure, idempotence, and transactions. The card has four frames in total: delivery, partitions, broadcast, and versioning.

![Kafka Starter demo](docs/screenshots/04-kafka-advanced.png)

---

## Project architecture

```
patterns/
├── src/main/
│   ├── java/.../patterns/       # Main Application (serves static files)
│   └── resources/static/
│       ├── index.html
│       ├── styles.css
│       ├── app.js               # Core: routing, search, themes, UML helpers
│       ├── pattern-index.js     # Index for home and search (generated)
│       ├── patterns/<id>.js     # 21 pattern modules loaded on demand
│       ├── robots.txt
│       └── sitemap.xml
├── tools/
│   ├── build-pattern-index.js   # Rebuild pattern-index.js
│   └── sync-snippets.js         # Sync code[] with .java files
├── factory/                     # Reference examples, outside the root build:
├── strategy/ state/ chains/ adapter/ bridge/ decorator/ facade/
├── circuit-breaker/ exceptionhandler/ logger-starter/ kafka-starter/
├── api-composition/ transactional-outbox/ transactional-inbox/
├── rate-limiter/ retry-jitter/ dead-letter-topic/ retry-topic/
├── backpressure/ cqrs/
└── docs/screenshots/
```

---

## Tech stack

| Layer | Stack |
|-------|-------|
| **Visualization (root build)** | Java 8, Spring Boot 2.7.18, Spring Web (`spring-boot-starter-web`) |
| **Examples (reference only, outside the build)** | Spring Web, Spring Data JPA (`javax.persistence`), Lombok, OpenFeign, Spring Kafka, Resilience4j, Apache Avro, PostgreSQL JDBC |
| **Integration** | Kafka producer/consumer, DLT, `@RetryableTopic`, Transactional Outbox/Inbox, API Composition |
| **Reliability** | Token bucket (local / Redis Lua), `RetryExecutor` with full jitter, bounded queue + `ThreadPoolExecutor`, Resilience4j Circuit Breaker |
| **Data** | `ReadWriteRoutingDataSource`, `LazyConnectionDataSourceProxy`; `cqrs/k8s/` has Service manifests and a StatefulSet scheme description |
| **AOP** | Spring AOP for Circuit Breaker, Rate Limit, and Retry; Exception Handler works via `@RestControllerAdvice` |
| **Frontend** | Vanilla HTML/CSS/JS with no bundler: core, index, lazy pattern modules, dark and light themes, search, card layout |
| **Build** | Gradle 8.5 + Maven `pom.xml` (both describe the same root project) |
| **Analytics** | 1×1 Scarf pixel (`static.scarf.sh`, no cookies) in `index.html` and at the bottom of this README |

---

## Maintaining content

```bash
# After editing .java files in the examples: update snippets in patterns/*.js
node tools/sync-snippets.js

# After editing titles, categories, or the set of patterns/*.js: rebuild the index
node tools/build-pattern-index.js
```

To add a pattern: create `src/main/resources/static/patterns/<id>.js` calling `App.registerPattern('<id>', { ... })` (metadata, `essence`, `diagram`, `demo`, `code`), add the card to `app.js` in `ORDER` and `NOTES`, add the category to `CATS`, and rebuild the index.

---

## License

[AGPL-3.0](./LICENSE) © 2026 baileyes/eyes

---

<img referrerpolicy="no-referrer-when-downgrade" src="https://static.scarf.sh/a.png?x-pxid=a0065889-b651-4376-a579-d45b6e1951d1" />

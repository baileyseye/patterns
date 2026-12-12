# patterns · baileyes/eyes

[Русский](README.md) · **[English](README.en.md)**

<p align="left">
  <a href="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml"><img src="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License: AGPL-3.0">
  <img src="https://img.shields.io/badge/Java-8%2B-orange?logo=openjdk&logoColor=white" alt="Java 8+">
  <img src="https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github" alt="Demo">
</p>

An interactive visualization of design patterns (GoF) on **Java Spring Boot** — with live JS demos, UML structures and source code.

---

## 📦 What's inside

| Section | Description |
|--------|----------|
| **21** patterns | 8 GoF patterns + 4 Spring infrastructure modules + 3 integration + 5 reliability + 1 distributed data |
| **7** categories | Creational, Structural, Behavioral, Spring Infra, Integration + Reliability + Distributed Data |
| **~125** Java classes | Real implementations, not pseudocode |
| **0** external dependencies | The frontend is pure HTML/CSS/JS, no CDN and no bundlers |

---

## 🚀 Quick start

```bash
# Сборка
./gradlew build

# Запуск (встроенный Tomcat)
java -jar build/patterns-visualization-0.0.1-SNAPSHOT.jar

# Открыть
http://localhost:8080
```

The frontend is static — it is served by the embedded Tomcat from `src/main/resources/static/`.

---

## 🌐 Deploying to GitHub Pages

The frontend makes no requests to the backend — every interactive demo runs in the browser, so the site can be published as ordinary static content.

On a push to `master`, the workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) copies `src/main/resources/static/` and publishes it to GitHub Pages.

1. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `master` (or run it manually: **Actions → Deploy frontend to GitHub Pages → Run workflow**).
3. The site will be available at `https://baileyseye.github.io/patterns/`.

Alternatives that need no Actions setup — Cloudflare Pages, Netlify or Vercel: point the root at `src/main/resources/static`, leave the build command empty and choose no framework.

---

## 🎯 Patterns

### GoF · Creational

> *Who creates objects, and how*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 01 | **Factory Method + Abstract Factory** | `factory/` | `ToyFactory.someOperation()` + `PetToyFactory` — two levels of factories. Products: `PetToy`, `BallToy`, `RopeToy`, `DogChewToy`, `CatScratcher` |

### GoF · Behavioral

> *Distribution of responsibility*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 02 | **Strategy** | `strategy/` | `Map<Animals, AnimalStrategy>` inside `AnimalContext`: strategy selection without `switch`. Strategies: `CatStrategy`, `DogStrategy` |
| 03 | **State** | `state/` | A document lifecycle of five states: three non-terminal (`UNDER_REVIEW`, `AWAITING_CONFIRMATION`, `REVISION_REQUIRED`) and two terminal ones. Transitions are defined in the `DocumentState` enum. Classes: `Document`, `DocumentService` |
| 04 | **Chains** (Chain of Responsibility) | `chains/` | `ChainManager` runs `ProcessDataDto` through a `List<ChainPart>` ordered by `@Order`; the DTO changes at every link. The second frame is `VariantChainManager` + `@ConditionalOnProperty(chain.mode)`: Spring picks either the `address` strategy (`1,3,5,7` — address normalization) or `delivery` (`2,4,6,8` — delivery enrichment) (Strategy inside Chain) |

### GoF · Structural

> *Composition of classes and objects*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 05 | **Adapter** | `adapter/` | `ToyAdapter` and `RoboToyAdapter` adapt incompatible legacy APIs (`OldCatToy.playOldToy(mode)`, `RoboCatToy.start(program)`) to the `NewCatToy.play()` contract. The `AdapterService` client does not change, and a new source is plugged in with a new adapter |
| 06 | **Bridge** | `bridge/` | `Animal` + `AnimalBehavior`: two independent hierarchies. `BridgeService` depends only on `List<Animal>` and calls `showBehavior()`, while `@Qualifier` binds `HappyCat` to `CatBehavior` and `HappyDog` to `DogBehavior` |
| 07 | **Decorator** | `decorator/` | `BaseServiceDecorator` wraps `BaseService`: `FirstDecorator`, `SecondDecorator` and `ThirdDecorator` add their own parts to `RandomDataDTO.data`. The tower is assembled at runtime via `performDecoratedAction(first, second, third)`, with no 2^N subclasses and no changes to `BaseService`. The demo shows the tower on the left, the call trace on the right, and a comparison with Proxy: extending the result versus controlling/replacing the call |
| 08 | **Facade + async composition** | `facade/`, `api-composition/` | `Facade.performTasks()` = `taskA.thenCombine(taskB)`. When run in parallel the total equals `max(A, B)`, not the sum; the client makes one call and knows nothing about the subsystems. Classes: `Facade`, `SubsystemA`, `SubsystemB`, `AsyncService` |

### Spring Infrastructure

> *Starters, aspects and cross-cutting infrastructure*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 09 | **Circuit-breaker** (Spring Aspect) | `circuit-breaker/` | `CircuitBreakerAspect` automatically wraps service methods in `defaultCircuitBreaker`. If the class already has a `CircuitBreaker` field, the aspect performs `pjp.proceed()` and does not impose the default policy: the service calls `userDataCircuitBreaker` itself with its own thresholds. The demo shows two sets of metrics and a "service owns its CircuitBreaker" mode |
| 10 | **GlobalExceptionHandler** | `exceptionhandler/` | Centralized error handling via `@RestControllerAdvice` + `@ExceptionHandler`: exception type → HTTP status and `ErrorResponse`. `@Order(Integer.MIN_VALUE)` protects security logic from a conflicting handler; `buildErrorResponseEntity` adds suppressed exceptions without changing the status |
| 11 | **Logger-starter** | `logger-starter/` | Color aspect logger: intercepts `..controller..*` and `..service..*`, colors lines by HTTP method (GET — green, POST — yellow, DELETE — red), service — blue, errors — bright red. Configured through auto-configuration |
| 12 | **Kafka-starter** | `kafka-starter/` | Producer + Consumer: acks 0/1/all, `min.insync.replicas`, idempotence and transactions, partitions vs consumer group, broadcast via a unique group, ConsumerOld/ConsumerNew versions. Custom JSON/Avro |

### Integration

> *Aggregation and consistency of remote microservices*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 13 | **api-composition (BFF)** | `api-composition/` | Backend-for-Frontend with Feign clients, DTO transformation, `@Qualifier` for the backends |
| 14 | **Transactional Outbox** | `transactional-outbox/` | `OrderService.createOrder()` writes `orders` and `outbox_event` in a single `@Transactional` transaction; `OutboxRelay` publishes `PENDING` events to Kafka and marks them `PUBLISHED` |
| 15 | **Transactional Inbox** | `transactional-inbox/` | `@KafkaListener` + `inbox_message` with PK `messageId`: the consumer first does an `INSERT` into the inbox, a duplicate is rejected by the unique key, then the inbox and the projection are committed in one transaction |

### Reliability

> *Limits, retries and failure isolation*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 16 | **Rate Limiter** | `rate-limiter/` | Token bucket per key (user/IP/tenant): burst within capacity, refill, `429 + Retry-After`; in-memory or atomic Redis Lua |
| 17 | **Retry + Jitter** | `retry-jitter/` | Exponential backoff with full jitter: `base × 2^attempt` + a random spread, so clients do not cause a retry storm |
| 18 | **Dead Letter Topic** | `dead-letter-topic/` | `DefaultErrorHandler` + `DeadLetterPublishingRecoverer`: once the retries are exhausted, the poison message goes to `orders.DLT`, then replay |
| 19 | **Retry Topic** | `retry-topic/` | `@RetryableTopic`: non-blocking retries via `orders-retry-0/1/2`, after them — `orders.DLT`, and the main consumer keeps working |
| 20 | **Backpressure** | `backpressure/` | Bounded queue + `ThreadPoolExecutor` + rejection policy: Abort → 429/503, CallerRuns, DiscardOldest, Discard |

### Distributed Data

> *Consistency and read/write routing*

| # | Pattern | Module | Description |
|---|---------|--------|----------|
| 21 | **CQRS + read/write splitting** | `cqrs/` | PostgreSQL StatefulSet + headless Service: `@Transactional` → primary, `@Transactional(readOnly=true)` → replicas via `ReadWriteRoutingDataSource`; replication lag and read-your-writes are shown separately |

---

## 🖥 Screenshots

### Main screen

The general visualization UI — navigation across patterns, categories, cards with UML diagrams.

![Main screen](docs/screenshots/01-overview.png)

### Chains — interactive demo

Visualization of the data processing chain: `ChainManager → FirstChainPart → SecondChainPart → Result`. The order of the steps is defined by Spring's `@Order`, and below the pipeline you can see a snapshot of `ProcessDataDto` at every stage — which fields each link changed.

The second frame shows the synergy with **Strategy**: `VariantChainManager` injects `List<VariantChainPart>`, and `@ConditionalOnProperty(name = "chain.mode")` keeps in the context either the `address` strategy — links `1,3,5,7` (address normalization) — or `delivery` — links `2,4,6,8` (delivery enrichment). The manager and the interface do not change — what changes is the strategy that assembles the chain.

![Chains Demo](docs/screenshots/02-chains-demo.png)

### Chains — Java code

`FirstChainPart` and `SecondChainPart` really transform `AddressData` and return a new `ProcessDataDto`. The variant links are marked with `@ConditionalOnProperty`, and `VariantChainManager` works with whatever list Spring has assembled.

![Chains Code](docs/screenshots/03-chains-code.png)

### Kafka — advanced mode

Four interactive frames: ACKs/ISR and failures, partitions vs consumers in a group, broadcast with a unique group, ConsumerOld/ConsumerNew migration. Shown here: `acks=0/1/all`, `min.insync.replicas`, producer/consumer crashes, an unavailable topic and the "1 partition → 1 consumer" rule.

![Kafka Advanced](docs/screenshots/04-kafka-advanced.png)

---

## 🏗 Project architecture

```
patterns/
├── src/main/
│   ├── java/.../patterns/       # Главный Application
│   └── resources/static/        # Фронтенд (HTML/CSS/JS)
├── strategy/                    # Strategy
├── state/                       # State
├── chains/                      # Chain of Responsibility
├── factory/                     # Factory + Abstract Factory
├── adapter/                     # Adapter
├── bridge/                      # Bridge
├── decorator/                   # Decorator
├── facade/                      # Facade
├── circuit-breaker/             # Spring AOP Circuit Breaker
├── exceptionhandler/            # Global Exception Handler
├── logger-starter/              # Color Logger Starter
├── kafka-starter/               # Kafka Producer/Consumer
├── api-composition/             # BFF (Backend-for-Frontend)
├── transactional-outbox/        # Outbox: atomic DB write + Kafka relay
├── transactional-inbox/         # Inbox: idempotent Kafka consumer
├── rate-limiter/                # Token bucket: local / Redis
├── retry-jitter/                # Exponential backoff + full jitter
├── dead-letter-topic/           # Kafka DLT + replay
├── retry-topic/                 # Non-blocking Kafka retries
├── backpressure/                # Bounded queue + rejection policy
└── cqrs/                        # PostgreSQL primary/replica routing
```

Every pattern is a separate Gradle module with its own `*Application.java` and embedded Tomcat.

---

## 📋 Tech stack

| Layer | Stack |
|------|------|
| **Backend** | Java 8, Spring Boot 2.7.18, Spring Web, Spring Data JPA, Lombok, SLF4J |
| **Integration** | Kafka (Confluent Avro schema), Spring Kafka DLT/Retry Topics, Transactional Outbox/Inbox |
| **Reliability** | Token bucket, Spring Retry, custom `ThreadPoolExecutor` backpressure |
| **Data** | PostgreSQL StatefulSet + headless Service, primary/replica routing |
| **AOP** | Spring AOP (Circuit Breaker, Exception Handler, Rate Limit, Retry) |
| **Frontend** | Vanilla HTML5, CSS3 (Grid/Flexbox, custom properties), ES6+ |
| **Build** | Gradle 8.5 (dual: Gradle + Maven pom.xml) |

---

## 📄 License

[AGPL-3.0](./LICENSE) © 2026 baileyes/eyes

---

<img referrerpolicy="no-referrer-when-downgrade" src="https://static.scarf.sh/a.png?x-pxid=a0065889-b651-4376-a579-d45b6e1951d1" />

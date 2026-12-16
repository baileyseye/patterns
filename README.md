# patterns · baileyes/eyes

**[Русский](README.md)** · [English](README.en.md)

<p align="left">
  <a href="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml"><img src="https://github.com/baileyseye/patterns/actions/workflows/deploy-pages.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License: AGPL-3.0">
  <img src="https://img.shields.io/badge/Java-8%2B-orange?logo=openjdk&logoColor=white" alt="Java 8+">
  <img src="https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github" alt="Demo">
</p>

Интерактивная визуализация паттернов и приёмов Java Spring Boot: суть, UML-структура, живые JS-демо и Java-код из репозитория `baileyes/eyes`.

---

## Что внутри

| Раздел | Описание |
|--------|----------|
| **21 карточка** | 8 карточек GoF (9 паттернов: Factory Method и Abstract Factory в одной карточке), 4 карточки интеграции и данных, 9 карточек надёжности и платформы |
| **3 полки** | Классические GoF · Интеграция и данные · Надёжность и платформа |
| **202 Java-файла** | 21 папка-пример с кодом; 106 сниппетов в интерфейсе синхронизированы с файлами |
| **0 сборщиков** | Фронтенд на vanilla HTML/CSS/JS: ядро, индекс и модули паттернов по требованию; на сайте есть 1×1 пиксель аналитики Scarf |

Паттерны GoF, интеграционные архитектуры и механизмы Spring/Kafka лежат на разных полках. В карточках «Надёжность и платформа» прямо указано, что это инфраструктурные решения, а не GoF-паттерны.

---

## Быстрый старт

```bash
# Сборка витрины
./gradlew build

# Запуск (встроенный Tomcat)
java -jar build/libs/patterns-visualization-0.0.1-SNAPSHOT.jar

# Открыть
http://localhost:8080
```

Фронтенд статический и лежит в `src/main/resources/static/`. Для правки интерфейса сборка не нужна: откройте `src/main/resources/static/index.html` в браузере или раздайте эту папку любым статическим сервером. Альтернатива Gradle: `mvn spring-boot:run`.

---

## Деплой на GitHub Pages

Фронтенд не обращается к бэкенду: все демо выполняются в браузере. Workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) при пуше в `master` копирует `src/main/resources/static/` вместе с `patterns/`, `pattern-index.js`, `robots.txt` и `sitemap.xml` на GitHub Pages.

1. В репозитории: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Запушьте в `master` или запустите вручную: **Actions → Deploy frontend to GitHub Pages → Run workflow**.
3. Сайт будет доступен по адресу `https://baileyseye.github.io/patterns/`.

---

## Как устроены примеры

Папки `factory/`, `strategy/`, `kafka-starter/` и остальные 18 не подключены к сборке: это справочные проекты-примеры. Корневая сборка собирает только витрину:

```
src/main/java/baileyes/eyes/patterns/PatternsVisualizationApplication.java
src/main/resources/static/...
```

В `settings.gradle` подключён только корневой проект `patterns-visualization`, а в корневом `build.gradle` и `pom.xml` есть лишь `spring-boot-starter-web`. Чтобы примеры компилировались, им нужны Lombok, Spring Data JPA, Spring Kafka, OpenFeign, Resilience4j, Apache Avro, PostgreSQL JDBC и другие библиотеки; этих зависимостей в корневой сборке нет.

Что при этом сделано для честности:

- Исходники примеров приведены к синтаксису и API Java 8: `javax.*` вместо `jakarta.*`, без `var`, `List.of` и `Stream.toList()`.
- Сниппеты в карточках не переписаны вручную, а синхронизируются с файлами командой `node tools/sync-snippets.js`. Пакеты в подписях кода совпадают с реальными файлами.
- Демо в браузере симулирует логику на JS и не запускает Java-код.
- `AgreementFacade` в API Composition обрабатывает сбой источника через `handle`: упавший сервис даёт пустой список, остальные данные возвращаются как частичный результат.
- В `cqrs/k8s/` лежат Service-манифесты и README с описанием схемы StatefulSet; отдельного манифеста StatefulSet нет.
- В `kafka-starter` используется Apache Avro без Confluent Schema Registry: в конфиге есть свойство `schema.registry.url`, но сериализация самописная.

---

## Паттерны и приёмы

### Классические GoF

| # | Название | Папка | Описание |
|---|----------|-------|----------|
| 01 | **Factory Method + Abstract Factory** | `factory/` | Два порождающих паттерна в одной карточке: `ToyFactory.someOperation()` + `PetToyFactory`, продукты `PetToy`, `BallToy`, `RopeToy`, `CatToy`, `DogToy` |
| 02 | **Adapter** | `adapter/` | `ToyAdapter` и `RoboToyAdapter` приводят несовместимые legacy API (`OldCatToy.playOldToy`, `RoboCatToy.start`) к контракту `NewCatToy.play()`, не меняя клиента и старые классы |
| 03 | **Bridge** | `bridge/` | Две независимые иерархии: `Animal` и `AnimalBehavior`; `BridgeService` зависит только от `List<Animal>`, реализации связываются через `@Qualifier` |
| 04 | **Decorator** | `decorator/` | Башня `BaseServiceDecorator` с `First/Second/ThirdDecorator` собирается в runtime без 2^N подклассов; в демо есть сравнение с Proxy |
| 05 | **Facade** | `facade/` | Единая точка входа `AsyncService.executeAsyncTasks()` скрывает `SubsystemA` и `SubsystemB` и их склейку через `thenCombine`; параллельный запуск относится к деталям реализации примера |
| 06 | **Strategy** | `strategy/` | `Map<Animals, AnimalStrategy>` внутри `AnimalContext` вместо `switch`: новая стратегия добавляется новым классом |
| 07 | **State** | `state/` | Жизненный цикл документа из пяти состояний; переходы описаны в `enum DocumentState`, `Document` делегирует вызов текущему состоянию |
| 08 | **Chain of Responsibility** | `chains/` | `ChainManager` прогоняет `ProcessDataDto` через `List<ChainPart>` с сортировкой по `@Order`; отдельный вариант цепочки выбирает `@ConditionalOnProperty(chain.mode)` |

### Интеграция и данные

| # | Название | Папка | Описание |
|---|----------|-------|----------|
| 09 | **API Composition (BFF)** | `api-composition/` | `CompositeController` → `AgreementFacade`: параллельные Feign-вызовы, склейка DTO в `Map<String, List<CommonDto>>`, частичный результат при сбое источника |
| 10 | **Transactional Outbox** | `transactional-outbox/` | `OrderService.createOrder()` пишет `orders` и `outbox_event` в одной транзакции; `OutboxRelay` публикует события в Kafka и помечает их `PUBLISHED`, доставка at-least-once |
| 11 | **Transactional Inbox** | `transactional-inbox/` | `@KafkaListener` + `inbox_message` с первичным ключом `messageId`: повторное сообщение отклоняется unique-ключом, inbox и проекция коммитятся одной транзакцией |
| 12 | **CQRS + Read/Write Splitting** | `cqrs/` | `@Transactional` идёт на primary, `@Transactional(readOnly = true)` на реплики через `ReadWriteRoutingDataSource`; показаны replication lag, read-your-writes и failover primary |

### Надёжность и платформа

| # | Название | Папка | Описание |
|---|----------|-------|----------|
| 13 | **Rate Limiter** | `rate-limiter/` | Token bucket на ключ (пользователь, IP, tenant): burst, refill, `429 + Retry-After`; in-memory вариант и атомарный Redis Lua |
| 14 | **Backpressure** | `backpressure/` | Ограниченная очередь и `ThreadPoolExecutor` с rejection policy: Abort → 429/503, CallerRuns, DiscardOldest, Discard |
| 15 | **Retry + Jitter** | `retry-jitter/` | Свой `RetryExecutor` и `@Retryable`: экспоненциальная задержка с full jitter против retry storm; повторяются только идемпотентные операции |
| 16 | **Retry Topic** | `retry-topic/` | `@RetryableTopic`: неблокирующие повторы через `orders-retry-0/1/2`, затем `orders.DLT`; основной consumer продолжает работу |
| 17 | **Dead Letter Topic** | `dead-letter-topic/` | `DefaultErrorHandler` + `DeadLetterPublishingRecoverer`: ядовитое сообщение уходит в `orders.DLT`, затем разбирается и возвращается в основной топик |
| 18 | **Circuit Breaker** | `circuit-breaker/` | `CircuitBreakerAspect` оборачивает service-методы в `defaultCircuitBreaker`; если в сервисе уже есть поле `CircuitBreaker`, аспект уступает управление ему. В основе Resilience4j |
| 19 | **Global Exception Handler** | `exceptionhandler/` | `@RestControllerAdvice` + `@ExceptionHandler`: единый JSON `ErrorResponse`, `@Order(Integer.MIN_VALUE)` для конфликтующих обработчиков, suppressed-исключения без смены статуса |
| 20 | **Logger Starter** | `logger-starter/` | `AspectLogger` перехватывает `..controller..*` и `..service..*`, красит строки по HTTP-методу и типу вызова; настраивается auto-configuration |
| 21 | **Kafka Starter** | `kafka-starter/` | Четыре сценария в одной карточке: acks и `min.insync.replicas`, партиции против consumer group, broadcast через unique group, версии `OrderEventConsumerOld/New` |

---

## Скриншоты

### Главная: три полки и честные счётчики

![Главная страница](docs/screenshots/01-overview.png)

### Chain of Responsibility: интерактивное демо

`ChainManager → FirstChainPart → SecondChainPart → Result`: порядок задаёт `@Order`, под пайплайном виден снимок `ProcessDataDto` после каждого звена. Второй кадр показывает выбор варианта цепочки через `@ConditionalOnProperty`.

![Демо Chain of Responsibility](docs/screenshots/02-chains-demo.png)

### Chain of Responsibility: Java-код

Вкладки файлов синхронизированы с реальными исходниками: `package`, импорты и Javadoc совпадают с файлами в `chains/`.

![Java-код Chain of Responsibility](docs/screenshots/03-chains-code.png)

### Kafka Starter: ACKs, ISR и отказы

Первый кадр демо: `acks` и `min.insync.replicas`, отказ брокера, идемпотентность и транзакции. Всего в карточке четыре кадра: delivery, partitions, broadcast и versioning.

![Kafka Starter Demo](docs/screenshots/04-kafka-advanced.png)

---

## Архитектура проекта

```
patterns/
├── src/main/
│   ├── java/.../patterns/       # Главный Application (отдаёт статику)
│   └── resources/static/
│       ├── index.html
│       ├── styles.css
│       ├── app.js               # Ядро: роутинг, поиск, темы, UML-хелперы
│       ├── pattern-index.js     # Индекс для главной и поиска (генерируется)
│       ├── patterns/<id>.js     # 21 модуль паттерна, грузится по требованию
│       ├── robots.txt
│       └── sitemap.xml
├── tools/
│   ├── build-pattern-index.js   # Пересобрать pattern-index.js
│   └── sync-snippets.js         # Синхронизировать code[] с .java-файлами
├── factory/                     # Примеры, не входят в корневую сборку:
├── strategy/ state/ chains/ adapter/ bridge/ decorator/ facade/
├── circuit-breaker/ exceptionhandler/ logger-starter/ kafka-starter/
├── api-composition/ transactional-outbox/ transactional-inbox/
├── rate-limiter/ retry-jitter/ dead-letter-topic/ retry-topic/
├── backpressure/ cqrs/
└── docs/screenshots/
```

---

## Технологии

| Слой | Стек |
|------|------|
| **Витрина (корневая сборка)** | Java 8, Spring Boot 2.7.18, Spring Web (`spring-boot-starter-web`) |
| **Примеры (справочно, вне сборки)** | Spring Web, Spring Data JPA (`javax.persistence`), Lombok, OpenFeign, Spring Kafka, Resilience4j, Apache Avro, PostgreSQL JDBC |
| **Интеграция** | Kafka producer/consumer, DLT, `@RetryableTopic`, Transactional Outbox/Inbox, API Composition |
| **Надёжность** | Token bucket (local / Redis Lua), `RetryExecutor` с full jitter, bounded queue + `ThreadPoolExecutor`, Resilience4j Circuit Breaker |
| **Данные** | `ReadWriteRoutingDataSource`, `LazyConnectionDataSourceProxy`; в `cqrs/k8s/` Service-манифесты и описание схемы StatefulSet |
| **AOP** | Spring AOP для Circuit Breaker, Rate Limit и Retry; Exception Handler работает через `@RestControllerAdvice` |
| **Фронтенд** | Vanilla HTML/CSS/JS без сборщика: ядро, индекс и ленивые модули паттернов, тёмная и светлая темы, поиск, разметка карточек |
| **Сборка** | Gradle 8.5 + Maven `pom.xml` (описывают один и тот же корневой проект) |
| **Аналитика** | 1×1 пиксель Scarf (`static.scarf.sh`, без cookies) в `index.html` и внизу этого README |

---

## Обслуживание контента

```bash
# После правок в .java-файлах примеров: обновить сниппеты в patterns/*.js
node tools/sync-snippets.js

# После правок заголовков, категорий или состава patterns/*.js: пересобрать индекс
node tools/build-pattern-index.js
```

Новый паттерн: создайте `src/main/resources/static/patterns/<id>.js` с вызовом `App.registerPattern('<id>', { ... })` (метаданные, `essence`, `diagram`, `demo`, `code`), добавьте карточку в `app.js` в `ORDER` и `NOTES`, категорию в `CATS` и пересоберите индекс.

---

## License

[AGPL-3.0](./LICENSE) © 2026 baileyes/eyes

---

<img referrerpolicy="no-referrer-when-downgrade" src="https://static.scarf.sh/a.png?x-pxid=a0065889-b651-4376-a579-d45b6e1951d1" />

/* Автогенерируемый индекс для главной страницы и поиска.
   Источник: src/main/resources/static/patterns/*.js. Пересборка: node tools/build-pattern-index.js */
window.PATTERN_META = {"javaFiles":202};
window.PATTERN_INDEX = [
  {
    "id": "adapter",
    "title": "Adapter",
    "subtitle": "ToyAdapter и RoboToyAdapter приводят несовместимые legacy API к NewCatToy без изменений клиента",
    "category": "gof",
    "javaClasses": [
      "NewCatToy",
      "OldCatToy",
      "RoboCatToy",
      "ToyAdapter",
      "RoboToyAdapter",
      "AdapterConfig",
      "AdapterService"
    ],
    "searchText": "adapter toyadapter и robotoyadapter приводят несовместимые legacy api к newcattoy без изменений клиента adapter gof newcattoy oldcattoy robocattoy toyadapter robotoyadapter adapterconfig adapterservice зачем adapter: клиенту нужен контракт newcattoy.play() , а legacy-классы дают другие методы: oldcattoy.playoldtoy(mode) и robocattoy.start(program) . подставить их напрямую нельзя — интерфейсы несовместимы. при этом legacy-класс может быть чужой библиотекой или кодом, который нельзя менять. что делает адаптер: реализует newcattoy и переводит play() в вызов legacy-метода. adapterservice зависит только от newcattoy , старые классы не меняются, а новый источник подключается новым адаптером. newcattoy.java oldcattoy.java robocattoy.java toyadapter.java robotoyadapter.java adapterconfig.java adapterservice.java"
  },
  {
    "id": "api-composition",
    "title": "API Composition (BFF)",
    "subtitle": "BFF: параллельные вызовы сервисов, склейка DTO и частичный ответ при сбое",
    "category": "architecture",
    "javaClasses": [
      "CompositeController",
      "AgreementFacade",
      "ConcurrentAgreementsService",
      "DmsAgreementsService",
      "PropertyAgreementsService",
      "TravelAgreementsService",
      "DmsClient",
      "PropertyClient",
      "TravelClient",
      "UserClient",
      "CommonDto",
      "DmsAgreementDto",
      "PropertyAgreementDto",
      "TravelAgreementDto",
      "PropertyType"
    ],
    "searchText": "api composition (bff) bff: параллельные вызовы сервисов, склейка dto и частичный ответ при сбое api-composition architecture compositecontroller agreementfacade concurrentagreementsservice dmsagreementsservice propertyagreementsservice travelagreementsservice dmsclient propertyclient travelclient userclient commondto dmsagreementdto propertyagreementdto travelagreementdto propertytype api composition: get /api/v1/agg/getagreementsbyindividualid возвращает completablefuture responseentity map string, list commondto . agreementfacade запускает параллельно dms/property/travel/user, результат склеивается в карту по типам. при падении одного источника — partial result. agreementfacade.java compositecontroller.java"
  },
  {
    "id": "backpressure",
    "title": "Backpressure",
    "subtitle": "Bounded queue + rejection policy: Abort / CallerRuns / Discard",
    "category": "reliability",
    "javaClasses": [
      "BackpressureProperties",
      "ExecutorConfig",
      "BoundedQueueService",
      "BackpressureController",
      "SubmitResult"
    ],
    "searchText": "backpressure bounded queue + rejection policy: abort / callerruns / discard backpressure reliability backpressureproperties executorconfig boundedqueueservice backpressurecontroller submitresult backpressure — это способ сказать продюсеру «медленнее», когда consumer не успевает. bounded queue + ограниченный pool не дают памяти и latency расти бесконечно. когда очередь заполнена, политика выбирает судьбу задачи: abortpolicy → 429/503 , callerrunspolicy → продюсер выполняет задачу сам, discardoldestpolicy → выбрасывает старую задачу. главное — метрика глубины очереди и явный ответ клиенту, а не молчаливое накопление. boundedqueueservice.java executorconfig.java backpressurecontroller.java"
  },
  {
    "id": "bridge",
    "title": "Bridge",
    "subtitle": "BridgeService → List<Animal> → AnimalBehavior: новые животные и поведения не меняют сервис",
    "category": "gof",
    "javaClasses": [
      "BridgeService",
      "Animal",
      "HappyCat",
      "HappyDog",
      "AnimalBehavior",
      "CatBehavior",
      "DogBehavior"
    ],
    "searchText": "bridge bridgeservice → list<animal> → animalbehavior: новые животные и поведения не меняют сервис bridge gof bridgeservice animal happycat happydog animalbehavior catbehavior dogbehavior bridge разделяет две иерархии: абстракцию ( animal → happycat/happydog ) и реализацию поведения ( animalbehavior → catbehavior/dogbehavior ). animal хранит protected animalbehavior behavior , а spring подставляет реализацию через @qualifier . что это даёт: bridgeservice зависит только от animal и перебирает list animal , ничего не зная о котах, собаках и конкретном поведении. новое животное или новое поведение добавляется отдельным классом, а не комбинацией подклассов. animal.java animalbehavior.java happycat.java happydog.java catbehavior.java dogbehavior.java bridgeservice.java"
  },
  {
    "id": "chains",
    "title": "Chain of Responsibility",
    "subtitle": "Цепочка обработчиков по @Order: DTO меняется на каждом звене, а вариант цепочки выбирает Spring",
    "category": "gof",
    "javaClasses": [
      "ChainPart",
      "ChainManager",
      "VariantChainPart",
      "VariantChainManager",
      "AddressData",
      "ProcessDataDto",
      "NormalizeCityPart",
      "StreetPart",
      "ZipPart",
      "AuditPart",
      "GeoPart",
      "PhonePart",
      "DeliveryPart",
      "SignaturePart"
    ],
    "searchText": "chain of responsibility цепочка обработчиков по @order: dto меняется на каждом звене, а вариант цепочки выбирает spring chains gof chainpart chainmanager variantchainpart variantchainmanager addressdata processdatadto normalizecitypart streetpart zippart auditpart geopart phonepart deliverypart signaturepart chain of responsibility: chainmanager инжектит list chainpart , spring сортирует звенья по @order , а менеджер передаёт dto дальше: process = chainpart.process(process) . каждое звено возвращает новый processdatadto , поэтому в демо видно, как объект меняется на каждом этапе. strategy внутри chain: второй фрейм показывает variantchainmanager с list variantchainpart . состав списка выбирает @conditionalonproperty(name = \"chain.mode\") : address → звенья 1,3,5,7 (нормализация адреса), delivery → 2,4,6,8 (обогащение доставки). менеджер и интерфейс не меняются — меняется стратегия сборки цепочки. chainpart.java addressdata.java chainmanager.java firstchainpart.java secondchainpart.java variantchainpart.java variantchainmanager.java normalizecitypart.java streetpart.java zippart.java auditpart.java geopart.java phonepart.java deliverypart.java signaturepart.java"
  },
  {
    "id": "circuit-breaker",
    "title": "Circuit Breaker",
    "subtitle": "CircuitBreakerAspect авто-оборачивает service-методы; поле CircuitBreaker отдаёт управление сервису",
    "category": "reliability",
    "javaClasses": [
      "CircuitBreakerAspect",
      "Resilience4jConfig"
    ],
    "searchText": "circuit breaker circuitbreakeraspect авто-оборачивает service-методы; поле circuitbreaker отдаёт управление сервису circuit-breaker reliability circuitbreakeraspect resilience4jconfig зачем circuit breaker: после серии ошибок downstream-сервиса breaker переходит в open и начинает быстро отдавать callnotpermittedexception , не добивая упавший сервис. через wait-duration — half_open и несколько пробных вызовов, затем closed . что делает аспект: circuitbreakeraspect оборачивает service-методы в defaultcircuitbreaker . но если в классе уже есть поле circuitbreaker , аспект делает pjp.proceed() и не навязывает default-политику: сервис сам вызывает свой breaker с собственными порогами. именно это показывает переключатель в демо. circuitbreakeraspect.java"
  },
  {
    "id": "cqrs",
    "title": "CQRS + Read/Write Splitting",
    "subtitle": "PostgreSQL StatefulSet: primary ← writes, headless Service + replicas ← reads",
    "category": "architecture",
    "javaClasses": [
      "ReadWriteRoutingDataSource",
      "DataSourceConfig",
      "OrderCommandService",
      "OrderQueryService",
      "Order",
      "OrderRepository",
      "OrderController"
    ],
    "searchText": "cqrs + read/write splitting postgresql statefulset: primary ← writes, headless service + replicas ← reads cqrs architecture readwriteroutingdatasource datasourceconfig ordercommandservice orderqueryservice order orderrepository ordercontroller cqrs разделяет команды и запросы. в полном cqrs у чтения и записи разные модели/проекции; здесь показан cqrs-lite — физическое read/write splitting. обычная @transactional -транзакция идёт на primary, а @transactional(readonly = true) — на реплики через readwriteroutingdatasource и lazyconnectiondatasourceproxy . headless service даёт стабильные dns-имена pod-ов, но не балансирует реплики: для чтения нужен отдельный read-service/оператор. помните про replication lag, read-your-writes и failover primary. readwriteroutingdatasource.java datasourceconfig.java ordercommandservice.java orderqueryservice.java"
  },
  {
    "id": "dead-letter-topic",
    "title": "Dead Letter Topic",
    "subtitle": "Poison message → retries в consumer → orders.DLT → replay",
    "category": "reliability",
    "javaClasses": [
      "KafkaConsumerConfig",
      "OrderListener",
      "DlqListener",
      "DlqReplayService",
      "OrderEvent"
    ],
    "searchText": "dead letter topic poison message → retries в consumer → orders.dlt → replay dead-letter-topic reliability kafkaconsumerconfig orderlistener dlqlistener dlqreplayservice orderevent dead letter topic не даёт «ядовитому» сообщению блокировать partition навсегда. defaulterrorhandler делает несколько повторных попыток, после чего deadletterpublishingrecoverer отправляет запись в orders.dlt . dlt — это карантин: ошибку можно разобрать, исправить и вручную вернуть сообщение в основной топик. важно не глотать сообщение молча и хранить причину ошибки/заголовки. kafkaconsumerconfig.java orderlistener.java dlqreplayservice.java"
  },
  {
    "id": "decorator",
    "title": "Decorator",
    "subtitle": "BaseService + First/Second/ThirdDecorator: новые возможности в runtime без 2^N подклассов",
    "category": "gof",
    "javaClasses": [
      "BaseService",
      "BaseServiceDecorator",
      "FirstDecorator",
      "SecondDecorator",
      "ThirdDecorator",
      "RandomDataDTO"
    ],
    "searchText": "decorator baseservice + first/second/thirddecorator: новые возможности в runtime без 2^n подклассов decorator gof baseservice baseservicedecorator firstdecorator seconddecorator thirddecorator randomdatadto decorator оборачивает объект тем же интерфейсом: baseservicedecorator хранит baseservice baseservice , вызывает super.performaction() и добавляет свой кусок результата. поэтому firstdecorator , seconddecorator и thirddecorator вкладываются друг в друга в любом порядке. что это даёт: baseservice не меняется, а комбинация возможностей собирается в runtime. без decorator для n независимых фич понадобилось бы до 2^n подклассов; с decorator — n классов-обёрток. performaction() у чистой базы и performdecoratedaction() у башни дают разные результаты. чем отличается от proxy: proxy реализует тот же интерфейс, но управляет вызовом (доступ, кэш, ленивая загрузка) и может вернуть замену. decorator не меняет смысл вызова — он расширяет результат, добавляя данные на каждом слое. baseservice.java baseservicedecorator.java firstdecorator.java seconddecorator.java thirddecorator.java randomdatadto.java"
  },
  {
    "id": "exception-handler",
    "title": "Global Exception Handler",
    "subtitle": "@RestControllerAdvice + @ExceptionHandler: единый JSON вместо стектрейса; @Order решает конфликты",
    "category": "reliability",
    "javaClasses": [
      "GlobalExceptionHandler",
      "SecurityExceptionHandler",
      "ConflictingSecurityExceptionHandler",
      "ErrorResponse"
    ],
    "searchText": "global exception handler @restcontrolleradvice + @exceptionhandler: единый json вместо стектрейса; @order решает конфликты exception-handler reliability globalexceptionhandler securityexceptionhandler conflictingsecurityexceptionhandler errorresponse суть: контроллер бросает исключение, @restcontrolleradvice перехватывает его глобально, а @exceptionhandler(тип) выбирает http-статус и тело errorresponse . клиент получает единый json вместо стектрейса. конфликт handler-ов: если два advice ловят securityexception , побеждает более приоритетный. @order(integer.min_value) гарантирует, что важная security-логика не будет перекрыта случайным хендлером коллеги. suppressed: вторичные исключения (например, при закрытии ресурсов в try-with-resources) добавляются к primary через addsuppressed() . builderrorresponseentity дописывает их в message и стек, не меняя http-статус. globalexceptionhandler.java securityexceptionhandler.java conflictingsecurityexceptionhandler.java errorresponse.java"
  },
  {
    "id": "facade",
    "title": "Facade",
    "subtitle": "Единая точка входа скрывает подсистемы и их асинхронную сборку результата",
    "category": "gof",
    "javaClasses": [
      "Facade",
      "SubsystemA",
      "SubsystemB",
      "AsyncService",
      "CustomAsyncConfig"
    ],
    "searchText": "facade единая точка входа скрывает подсистемы и их асинхронную сборку результата facade gof facade subsystema subsystemb asyncservice customasyncconfig facade — единая точка входа к группе подсистем: клиент вызывает asyncservice.executeasynctasks() , а фасад сам запускает subsystema и subsystemb , объединяет результаты через taska.thencombine(taskb, ...) и отдаёт один completablefuture . меньше знаний у клиента: один вызов вместо знания двух подсистем, порядка запуска и правил слияния. слабая связанность: клиент зависит от фасада, а не от subsystema/b — подсистему можно заменить или разделить. композиция в одном месте: параллельность, объединение результатов и обработка ошибок живут внутри фасада. производительность: подсистемы запускаются параллельно, поэтому итог — max(a, b) , а не сумма. важно: параллельный запуск и thencombine — деталь реализации этого примера. сам facade — про единый интерфейс и сокрытие подсистем; синхронный фасад устроен так же. facade.java subsystema.java subsystemb.java asyncservice.java customasyncconfig.java"
  },
  {
    "id": "factory",
    "title": "Factory Method + Abstract Factory",
    "subtitle": "Factory Method — один продукт; Abstract Factory — согласованная пара CatToy + DogToy",
    "category": "gof",
    "javaClasses": [
      "PetToy",
      "BallToy",
      "RopeToy",
      "ToyFactory",
      "BallToyFactory",
      "RopeToyFactory",
      "CatToy",
      "DogToy",
      "PetToyFactory",
      "FirstTypeToyFactory",
      "ScratcherChewToyFactory",
      "CatBall",
      "DogBone",
      "CatScratcher",
      "DogChewToy"
    ],
    "searchText": "factory method + abstract factory factory method — один продукт; abstract factory — согласованная пара cattoy + dogtoy factory gof pettoy balltoy ropetoy toyfactory balltoyfactory ropetoyfactory cattoy dogtoy pettoyfactory firsttypetoyfactory scratcherchewtoyfactory catball dogbone catscratcher dogchewtoy factory method оставляет решение о конкретном продукте подклассу: toyfactory.someoperation() вызывает createtoy() и работает только с интерфейсом pettoy . abstract factory создаёт семейство: pettoyfactory объявляет createcattoy() и createdogtoy() , а firsttypetoyfactory / scratcherchewtoyfactory возвращают совместимую пару cattoy + dogtoy . pettoy.java toyfactory.java balltoyfactory.java ropetoyfactory.java cattoy.java dogtoy.java pettoyfactory.java firsttypetoyfactory.java scratcherchewtoyfactory.java toyproductionservice.java pettoyfactoryservice.java"
  },
  {
    "id": "kafka-starter",
    "title": "Kafka Starter",
    "subtitle": "Четыре сценария в одной карточке: acks/ISR, consumer groups, broadcast и версии consumer-ов",
    "category": "reliability",
    "javaClasses": [
      "KafkaProducerServiceImpl",
      "KafkaConsumerServiceImpl",
      "KafkaProducerConfiguration",
      "KafkaConsumerConfiguration",
      "KafkaTopicConfig",
      "BroadcastOrderConsumer",
      "OrderEventConsumerOld",
      "OrderEventConsumerNew"
    ],
    "searchText": "kafka starter четыре сценария в одной карточке: acks/isr, consumer groups, broadcast и версии consumer-ов kafka-starter reliability kafkaproducerserviceimpl kafkaconsumerserviceimpl kafkaproducerconfiguration kafkaconsumerconfiguration kafkatopicconfig broadcastorderconsumer ordereventconsumerold ordereventconsumernew producer: sendidempotentmessage + транзакции; acks=all ждёт все isr, min.insync.replicas не даёт подтвердить запись при слишком маленьком isr. acks=0 — at-most-once, acks=all + idempotence — exactly-once для producer-сессии. partitions: партиция — единица параллелизма. в одной consumer group партиция достаётся максимум одному consumer-у; если consumers больше партиций, лишние простаивают. broadcast: без общего group.id (или с уникальным group на инстанс) каждый consumer читает все партиции. это fan-out, а не распределение работы. для миграции consumerold/consumernew можно временно держать две группы на одном топике. kafkaproducerconfiguration.java kafkaconsumerconfiguration.java kafkaproducerserviceimpl.java broadcastorderconsumer.java ordereventconsumerold.java ordereventconsumernew.java"
  },
  {
    "id": "logger-starter",
    "title": "Logger Starter",
    "subtitle": "AspectLogger красит HTTP-логи по методу: GET — зелёный, POST — жёлтый, DELETE — красный",
    "category": "reliability",
    "javaClasses": [
      "AspectLogger",
      "LogColor",
      "LoggerConfig",
      "DemoController",
      "DemoService"
    ],
    "searchText": "logger starter aspectlogger красит http-логи по методу: get — зелёный, post — жёлтый, delete — красный logger-starter reliability aspectlogger logcolor loggerconfig democontroller demoservice aspectlogger — аспект из стартера: перехватывает пакеты ..controller..* и ..service..* и пишет [start] / [end] с аргументами, результатом и временем. бизнес-код не меняется — достаточно подключить зависимость. зачем цвета: строка окрашивается по смыслу. get — зелёный, post — жёлтый, delete — красный, вызовы service — синие, исключения — ярко-красные. ошибку и опасную операцию видно сразу, не читая каждую строку лога. aspectlogger.java logcolor.java democontroller.java demoservice.java loggerconfig.java"
  },
  {
    "id": "rate-limiter",
    "title": "Rate Limiter",
    "subtitle": "Token bucket: burst + refill → 429 и Retry-After · local / Redis",
    "category": "reliability",
    "javaClasses": [
      "RateLimit",
      "TokenBucket",
      "InMemoryRateLimiter",
      "RedisRateLimiter",
      "RateLimitAspect",
      "RateLimitExceededException"
    ],
    "searchText": "rate limiter token bucket: burst + refill → 429 и retry-after · local / redis rate-limiter reliability ratelimit tokenbucket inmemoryratelimiter redisratelimiter ratelimitaspect ratelimitexceededexception rate limiter ограничивает скорость запросов на ключ: пользователя, ip или tenant. token bucket разрешает короткий burst в пределах capacity , а затем пополняет токены со скоростью refilltokens / refillperiod . пустой bucket → 429 too many requests и retry-after . в одном инстансе достаточно concurrenthashmap , в кластере — атомарный token bucket в redis (lua). tokenbucket.java ratelimitaspect.java redisratelimiter.java"
  },
  {
    "id": "retry-jitter",
    "title": "Retry + Jitter",
    "subtitle": "Exponential backoff + full jitter против retry storm",
    "category": "reliability",
    "javaClasses": [
      "Retryable",
      "RetryPolicy",
      "ExponentialBackoff",
      "RetryExecutor",
      "RetryableAspect",
      "RetryExhaustedException"
    ],
    "searchText": "retry + jitter exponential backoff + full jitter против retry storm retry-jitter reliability retryable retrypolicy exponentialbackoff retryexecutor retryableaspect retryexhaustedexception retry + jitter — это не просто «повторить три раза». без задержки и jitter все клиенты повторяют запрос одновременно и добивают уже перегруженный сервис. экспоненциальная задержка base × 2^attempt даёт сервису время восстановиться, а full jitter — случайный разброс [0, delay] — разносит повторы по времени. повторять можно только идемпотентные операции, иначе появятся дубликаты. exponentialbackoff.java retryexecutor.java retryableaspect.java"
  },
  {
    "id": "retry-topic",
    "title": "Retry Topic",
    "subtitle": "Non-blocking retries: orders → retry-0/1/2 → orders.DLT",
    "category": "reliability",
    "javaClasses": [
      "OrderListener",
      "OrderEvent"
    ],
    "searchText": "retry topic non-blocking retries: orders → retry-0/1/2 → orders.dlt retry-topic reliability orderlistener orderevent retry topic — это неблокирующий retry для kafka. вместо thread.sleep() внутри consumer-потока сообщение перекладывается в отдельный topic на нужную задержку: orders-retry-0 , orders-retry-1 , orders-retry-2 . основной partition продолжает обрабатывать другие сообщения. когда попытки закончились, сообщение уходит в orders.dlt . spring kafka умеет создавать эту цепочку через @retryabletopic . orderlistener.java orderevent.java"
  },
  {
    "id": "state",
    "title": "State",
    "subtitle": "Пять состояний документа: состояние меняется внутри объекта, а не выбирается снаружи",
    "category": "gof",
    "javaClasses": [
      "DocumentState",
      "Document",
      "DocumentService"
    ],
    "searchText": "state пять состояний документа: состояние меняется внутри объекта, а не выбирается снаружи state gof documentstate document documentservice паттерн state : каждая константа enum documentstate сама переопределяет переходы и возвращает следующее состояние. document лишь делегирует вызов: state = state.sendforconfirmation(this) . чем отличается от strategy: стратегию выбирают снаружи и обычно не меняют, а состояние — часть объекта. после вызова document.state заменяется, поэтому следующий вызов обрабатывает уже новое состояние. в жизненном цикле три нетерминальных состояния: under_review , awaiting_confirmation и revision_required . documentstate.java document.java documentservice.java"
  },
  {
    "id": "strategy",
    "title": "Strategy",
    "subtitle": "Map<Animals, AnimalStrategy> вместо switch: новая стратегия не меняет getAnimal()",
    "category": "gof",
    "javaClasses": [
      "AnimalStrategy",
      "CatStrategy",
      "DogStrategy",
      "AnimalContext",
      "AnimalService",
      "Cat",
      "Dog",
      "Animals"
    ],
    "searchText": "strategy map<animals, animalstrategy> вместо switch: новая стратегия не меняет getanimal() strategy gof animalstrategy catstrategy dogstrategy animalcontext animalservice cat dog animals strategy заменяет ветвление по типу на объект-стратегию: animalcontext хранит map animals, animalstrategy и делает один lookup — strategies.get(type).getanimal() . что это даёт: новая стратегия — это новый класс и регистрация в map, а getanimal() не меняется. стратегии тестируются отдельно, а неизвестный ключ даёт illegalargumentexception → http 400 . animalstrategy.java animalcontext.java catstrategy.java dogstrategy.java animalservice.java cat.java dog.java animals.java"
  },
  {
    "id": "transactional-inbox",
    "title": "Transactional Inbox",
    "subtitle": "INSERT-first: PK messageId — барьер идемпотентности · проекция в той же транзакции",
    "category": "architecture",
    "javaClasses": [
      "OrderEventConsumer",
      "OrderEventHandler",
      "InboxMessage",
      "InboxMessageRepository",
      "OrderProjection",
      "OrderProjectionRepository",
      "OrderCreatedEvent",
      "DuplicateInboxMessageException"
    ],
    "searchText": "transactional inbox insert-first: pk messageid — барьер идемпотентности · проекция в той же транзакции transactional-inbox architecture ordereventconsumer ordereventhandler inboxmessage inboxmessagerepository orderprojection orderprojectionrepository ordercreatedevent duplicateinboxmessageexception transactional inbox делает consumer идемпотентным через insert-first . первым шагом handler пытается вставить сообщение в inbox_message , где messageid — первичный ключ/unique key. если событие уже обработано, insert отклоняется бд, бизнес-изменение не выполняется, а listener подтверждает offset. для нового сообщения insert inbox и обновление проекции коммитятся одной транзакцией; при падении до commit откатываются оба изменения, и kafka повторяет доставку. ordereventhandler.java ordereventconsumer.java duplicateinboxmessageexception.java inboxmessage.java"
  },
  {
    "id": "transactional-outbox",
    "title": "Transactional Outbox",
    "subtitle": "@Transactional: orders + outbox_event → relay → Kafka · at-least-once",
    "category": "architecture",
    "javaClasses": [
      "OrderService",
      "OutboxEvent",
      "OutboxStatus",
      "OutboxEventRepository",
      "OutboxRelay",
      "OutboxEventPublisher",
      "KafkaOutboxEventPublisher",
      "Order",
      "OrderRepository"
    ],
    "searchText": "transactional outbox @transactional: orders + outbox_event → relay → kafka · at-least-once transactional-outbox architecture orderservice outboxevent outboxstatus outboxeventrepository outboxrelay outboxeventpublisher kafkaoutboxeventpublisher order orderrepository transactional outbox устраняет dual-write problem: заказ и событие для kafka сохраняются в одной локальной транзакции. публикация вынесена в outboxrelay : если брокер недоступен, бизнес-транзакция всё равно коммитится, событие остаётся в pending и уйдёт позже. гарантия доставки — at-least-once, поэтому потребитель должен дедуплицировать сообщения (см. transactional inbox). orderservice.java outboxevent.java outboxrelay.java kafkaoutboxeventpublisher.java"
  }
];

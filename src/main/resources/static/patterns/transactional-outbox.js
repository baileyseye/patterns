/* ==========================================================================
   Паттерн: transactional-outbox
   Загружается по требованию из app.js (роутинг #/transactional-outbox)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 14. TRANSACTIONAL OUTBOX ===== */
    App.registerPattern('transactional-outbox', {
        title: 'Transactional Outbox', subtitle: '@Transactional: orders + outbox_event → relay → Kafka · at-least-once', category: 'architecture',
        javaClasses: ['OrderService', 'OutboxEvent', 'OutboxStatus', 'OutboxEventRepository', 'OutboxRelay', 'OutboxEventPublisher', 'KafkaOutboxEventPublisher', 'Order', 'OrderRepository'],
        essence: '<p><strong>Transactional Outbox</strong> устраняет dual-write problem: заказ и событие для Kafka сохраняются в <em>одной</em> локальной транзакции. ' +
            'Публикация вынесена в <code>OutboxRelay</code>: если брокер недоступен, бизнес-транзакция всё равно коммитится, событие остаётся в <code>PENDING</code> и уйдёт позже. ' +
            'Гарантия доставки — at-least-once, поэтому потребитель должен дедуплицировать сообщения (см. Transactional Inbox).</p>',
        diagram: function (host) {
            var u = new Uml(880, 250);
            u.box(20, 20, 260, 'OrderService', '@Service @Transactional', ['+ createOrder(customerId, amount)', '- save order + outbox event'], 'spring');
            u.box(350, 20, 250, 'OutboxEventRepository', 'Spring Data', ['+ save(event)', '+ findTop100ByStatusOrderByCreatedAtAsc'], 'iface');
            u.box(660, 20, 210, 'OutboxRelay', '@Scheduled', ['+ publishPendingEvents()', '- publish + mark PUBLISHED'], 'spring');
            u.box(20, 150, 260, 'OrderRepository', 'Spring Data', ['+ save(order)'], 'iface');
            u.box(350, 150, 250, 'OutboxEvent', '@Entity', ['id, aggregateId, eventType', 'payload, status, attempts'], 'entity');
            u.box(660, 150, 210, 'KafkaOutboxEventPublisher', '@Component', ['+ publish(event)', 'KafkaTemplate<String, String>'], 'spring');
            u.arrow(150, 88, 150, 150, 'dep', 'save order');
            u.arrow(280, 55, 350, 55, 'dep', 'save event');
            u.arrow(475, 88, 475, 150, 'dep', 'PENDING rows');
            u.arrow(660, 55, 600, 55, 'dep', 'poll');
            u.arrow(765, 88, 765, 150, 'dep', 'publish');
            put(host, u, 'Событие живёт в БД до подтверждения брокером: потерять его при падении приложения нельзя.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-order>POST /api/orders</button>' +
                '<button class="btn" data-relay>relay pending</button>' +
                '<label class="switch"><input type="checkbox" id="obDown"><span class="track"></span>broker down</label>' +
                '<label class="switch"><input type="checkbox" id="obFail"><span class="track"></span>сбой COMMIT</label>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="tx-stage">' +
                '<div class="panel tx-boundary" id="obTx">' +
                '<div class="tx-head"><h4>Local DB · одна транзакция</h4><span class="tx-badge">@Transactional</span></div>' +
                '<div class="tx-tables">' +
                '<div class="db-card"><h5>orders</h5><div class="table-scroll"><table class="db-table" id="obOrders"><thead><tr><th>order_id</th><th>amount</th><th>status</th></tr></thead><tbody></tbody></table></div><div class="db-empty" id="obOrdersEmpty">пусто</div></div>' +
                '<div class="db-card"><h5>outbox_event</h5><div class="table-scroll"><table class="db-table" id="obEvents"><thead><tr><th>event_id</th><th>type</th><th>status</th></tr></thead><tbody></tbody></table></div><div class="db-empty" id="obEventsEmpty">пусто</div></div>' +
                '</div>' +
                '<div class="tx-state" id="obTxState">idle</div>' +
                '</div>' +
                '<div class="relay-col">' +
                '<div class="panel"><h4>OutboxRelay · @Scheduled</h4>' +
                '<div class="relay-flow">' +
                '<span class="relay-node" id="obNodePoll">poll PENDING</span><span class="relay-arrow">→</span>' +
                '<span class="relay-node" id="obNodePub">publish</span><span class="relay-arrow">→</span>' +
                '<span class="relay-node" id="obNodeSent">mark PUBLISHED</span>' +
                '</div>' +
                '<div class="topic-box" id="obTopic">order-events · 0 events</div>' +
                '<div class="hint" id="obRelayNote"></div>' +
                '</div>' +
                '</div>' +
                '</div>' +
                '<div id="obTerm" style="margin-top:14px"></div>' +
                '<p class="hint">Выключите <b>broker down</b> — relay сам дошлёт накопленные события. Включите <b>сбой COMMIT</b> — order и outbox_event исчезнут вместе: запись остаётся атомарной.</p>';
            var term = ctx.terminal('OrderService · OutboxRelay');
            host.querySelector('#obTerm').appendChild(term.node);
            var tx = host.querySelector('#obTx'), txState = host.querySelector('#obTxState');
            var ordersBody = host.querySelector('#obOrders tbody'), eventsBody = host.querySelector('#obEvents tbody');
            var ordersEmpty = host.querySelector('#obOrdersEmpty'), eventsEmpty = host.querySelector('#obEventsEmpty');
            var topic = host.querySelector('#obTopic'), relayNote = host.querySelector('#obRelayNote');
            var orders = [], events = [], published = 0, epoch = 0, creating = false, relayBusy = false, retryTimer = null;
            function short(id) { return String(id).slice(0, 8); }
            function renderOrders() {
                ordersBody.innerHTML = orders.map(function (o) {
                    return '<tr><td>' + esc(short(o.id)) + '</td><td>' + esc(o.amount) + '</td><td><span class="tx-pill created">' + esc(o.status) + '</span></td></tr>';
                }).join('');
                ordersEmpty.hidden = orders.length > 0;
            }
            function renderEvents() {
                eventsBody.innerHTML = events.map(function (e) {
                    var label = e.status + (e.attempts ? ' · ' + e.attempts + '×' : '');
                    return '<tr><td>' + esc(short(e.id)) + '</td><td>' + esc(e.type) + '</td><td><span class="tx-pill ' + (e.status === 'PUBLISHED' ? 'published' : 'pending') + '">' + esc(label) + '</span></td></tr>';
                }).join('');
                eventsEmpty.hidden = events.length > 0;
            }
            function setTx(state, text) {
                tx.classList.remove('active', 'committed', 'rolledback');
                if (state) tx.classList.add(state);
                txState.textContent = text;
            }
            function flash(node) {
                if (!node) return;
                node.classList.add('lit');
                ctx.later(650, function () { node.classList.remove('lit'); });
            }
            function nextPending() {
                for (var i = 0; i < events.length; i++) if (events[i].status === 'PENDING') return events[i];
                return null;
            }
            function relay() {
                if (relayBusy) return;
                var event = nextPending();
                if (!event) { relayNote.textContent = 'нет PENDING-событий'; return; }
                if (host.querySelector('#obDown').checked) {
                    relayNote.innerHTML = '<span style="color:var(--warn)">broker недоступен: событие остаётся в PENDING, retry через 2 с</span>';
                    if (!retryTimer) retryTimer = ctx.later(2000, function () { retryTimer = null; relay(); });
                    return;
                }
                var myEpoch = epoch;
                relayBusy = true;
                relayNote.textContent = '';
                flash(host.querySelector('#obNodePoll'));
                term.info('poll PENDING: ' + event.type + ' event_id=' + short(event.id), 'OutboxRelay');
                ctx.later(320, function () {
                    if (myEpoch !== epoch) return;
                    flash(host.querySelector('#obNodePub'));
                    term.info('publish topic=order-events key=' + short(event.aggregateId), 'OutboxRelay');
                    ctx.later(460, function () {
                        if (myEpoch !== epoch) return;
                        event.status = 'PUBLISHED';
                        published++;
                        flash(host.querySelector('#obNodeSent'));
                        renderEvents();
                        topic.textContent = 'order-events · ' + published + ' event(s)';
                        term.ok('offset=' + published + ' → outbox_event.status=PUBLISHED', 'OutboxRelay');
                        relayBusy = false;
                        ctx.later(320, function () { if (myEpoch === epoch) relay(); });
                    });
                });
            }
            function createOrder() {
                if (creating) return;
                creating = true;
                var myEpoch = epoch;
                var order = { id: ctx.uuid(), amount: (49 + Math.floor(Math.random() * 50)) + '.00', status: 'CREATED' };
                var event = { id: ctx.uuid(), aggregateId: order.id, type: 'OrderCreated', status: 'PENDING', attempts: 0 };
                setTx('active', 'BEGIN · insert order + insert outbox');
                term.info('BEGIN', 'OrderService');
                term.info('INSERT INTO orders (id=' + short(order.id) + ', amount=' + order.amount + ')', 'OrderService');
                term.info('INSERT INTO outbox_event (id=' + short(event.id) + ', type=OrderCreated)', 'OrderService');
                orders.push(order); events.push(event); renderOrders(); renderEvents();
                ctx.later(520, function () {
                    if (myEpoch !== epoch) return;
                    if (host.querySelector('#obFail').checked) {
                        orders.pop(); events.pop(); renderOrders(); renderEvents();
                        setTx('rolledback', 'ROLLED BACK · COMMIT failed');
                        term.error('COMMIT failed: simulated DB error → order и outbox_event откатились', 'OrderService');
                    } else {
                        setTx('committed', 'COMMITTED · order + outbox event');
                        term.ok('COMMIT: order + outbox_event в одной транзакции', 'OrderService');
                        ctx.later(450, function () { if (myEpoch === epoch) relay(); });
                    }
                    creating = false;
                });
            }
            function clearAll() {
                epoch++;
                creating = false; relayBusy = false;
                if (retryTimer) { ctx.cancel(retryTimer); retryTimer = null; }
                orders = []; events = []; published = 0;
                renderOrders(); renderEvents(); setTx('', 'idle');
                topic.textContent = 'order-events · 0 events';
                relayNote.textContent = '';
                term.clear();
            }
            host.querySelector('[data-order]').addEventListener('click', createOrder);
            host.querySelector('[data-relay]').addEventListener('click', relay);
            host.querySelector('[data-clear]').addEventListener('click', clearAll);
            host.querySelector('#obDown').addEventListener('change', function (e) {
                if (!e.target.checked) {
                    if (retryTimer) { ctx.cancel(retryTimer); retryTimer = null; }
                    relay();
                }
            });
            renderOrders(); renderEvents();
        },
        code: [
            { file: 'OrderService.java', pkg: 'baileyes.eyes.transactionaloutbox.service', src:
                    `package baileyes.eyes.transactionaloutbox.service;

import baileyes.eyes.transactionaloutbox.entity.Order;
import baileyes.eyes.transactionaloutbox.entity.OrderStatus;
import baileyes.eyes.transactionaloutbox.entity.OutboxEvent;
import baileyes.eyes.transactionaloutbox.entity.OutboxStatus;
import baileyes.eyes.transactionaloutbox.event.OrderCreatedEvent;
import baileyes.eyes.transactionaloutbox.repository.OrderRepository;
import baileyes.eyes.transactionaloutbox.repository.OutboxEventRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private static final String ORDER_CREATED = "OrderCreated";

    private final OrderRepository orderRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    /**
     * Бизнес-запись и outbox-событие коммитятся одной локальной транзакцией.
     * Публикация в Kafka выполняется отдельно — после успешного COMMIT.
     */
    @Transactional
    public Order createOrder(String customerId, BigDecimal amount) {
        UUID orderId = UUID.randomUUID();
        Instant now = Instant.now();

        Order order = new Order();
        order.setId(orderId);
        order.setCustomerId(customerId);
        order.setAmount(amount);
        order.setStatus(OrderStatus.CREATED);
        order.setCreatedAt(now);
        orderRepository.save(order);

        UUID eventId = UUID.randomUUID();
        OrderCreatedEvent payload = new OrderCreatedEvent(eventId, orderId, customerId, amount, now);

        OutboxEvent event = new OutboxEvent();
        event.setId(eventId);
        event.setAggregateId(orderId);
        event.setEventType(ORDER_CREATED);
        event.setPayload(toJson(payload));
        event.setStatus(OutboxStatus.PENDING);
        event.setCreatedAt(now);
        outboxEventRepository.save(event);

        log.info("Order {} and outbox event {} saved in one transaction", orderId, eventId);
        return order;
    }

    private String toJson(OrderCreatedEvent payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Cannot serialize OrderCreatedEvent", e);
        }
    }
}
` },
            { file: 'OutboxEvent.java', pkg: 'baileyes.eyes.transactionaloutbox.entity', src:
                    `package baileyes.eyes.transactionaloutbox.entity;

import java.time.Instant;
import java.util.UUID;
import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.EnumType;
import javax.persistence.Enumerated;
import javax.persistence.Id;
import javax.persistence.Index;
import javax.persistence.Lob;
import javax.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "outbox_event",
    indexes = @Index(name = "ix_outbox_status_created", columnList = "status, created_at")
)
@Getter
@Setter
@NoArgsConstructor
public class OutboxEvent {

    @Id
    private UUID id;

    @Column(name = "aggregate_id", nullable = false)
    private UUID aggregateId;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Lob
    @Column(nullable = false)
    private String payload;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OutboxStatus status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(nullable = false)
    private int attempts;

    @Column(name = "last_error", length = 1000)
    private String lastError;
}
` },
            { file: 'OutboxRelay.java', pkg: 'baileyes.eyes.transactionaloutbox.service', src:
                    `package baileyes.eyes.transactionaloutbox.service;

import baileyes.eyes.transactionaloutbox.entity.OutboxEvent;
import baileyes.eyes.transactionaloutbox.entity.OutboxStatus;
import baileyes.eyes.transactionaloutbox.publisher.OutboxEventPublisher;
import baileyes.eyes.transactionaloutbox.repository.OutboxEventRepository;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class OutboxRelay {

    private final OutboxEventRepository outboxEventRepository;
    private final OutboxEventPublisher publisher;

    /**
     * Публикует накопленные события. При ошибке событие остаётся PENDING
     * и будет повторено на следующем тике планировщика.
     */
    @Scheduled(fixedDelayString = "\${outbox.relay.fixed-delay-ms:2000}")
    @Transactional
    public void publishPendingEvents() {
        List<OutboxEvent> batch = outboxEventRepository
            .findTop100ByStatusOrderByCreatedAtAsc(OutboxStatus.PENDING);

        for (OutboxEvent event : batch) {
            try {
                publisher.publish(event);
                event.setStatus(OutboxStatus.PUBLISHED);
                event.setPublishedAt(Instant.now());
                event.setLastError(null);
            } catch (Exception e) {
                event.setAttempts(event.getAttempts() + 1);
                event.setLastError(e.getMessage());
                log.warn("Outbox event {} is still PENDING, attempt {}",
                    event.getId(), event.getAttempts(), e);
            }
        }
    }
}
` },
            { file: 'KafkaOutboxEventPublisher.java', pkg: 'baileyes.eyes.transactionaloutbox.publisher', src:
                    `package baileyes.eyes.transactionaloutbox.publisher;

import baileyes.eyes.transactionaloutbox.entity.OutboxEvent;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class KafkaOutboxEventPublisher implements OutboxEventPublisher {

    static final String TOPIC = "order-events";

    private final KafkaTemplate<String, String> kafkaTemplate;

    @Override
    public void publish(OutboxEvent event) throws Exception {
        kafkaTemplate
            .send(TOPIC, event.getAggregateId().toString(), event.getPayload())
            .get(5, TimeUnit.SECONDS);

        log.info("Published outbox event {} type={}", event.getId(), event.getEventType());
    }
}
` }
        ]
    });

})(window.App);

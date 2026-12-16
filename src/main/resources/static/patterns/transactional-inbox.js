/* ==========================================================================
   Паттерн: transactional-inbox
   Загружается по требованию из app.js (роутинг #/transactional-inbox)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 15. TRANSACTIONAL INBOX ===== */
    App.registerPattern('transactional-inbox', {
        title: 'Transactional Inbox', subtitle: 'INSERT-first: PK messageId — барьер идемпотентности · проекция в той же транзакции', category: 'architecture',
        javaClasses: ['OrderEventConsumer', 'OrderEventHandler', 'InboxMessage', 'InboxMessageRepository', 'OrderProjection', 'OrderProjectionRepository', 'OrderCreatedEvent', 'DuplicateInboxMessageException'],
        essence: '<p><strong>Transactional Inbox</strong> делает consumer идемпотентным через <em>insert-first</em>. ' +
            'Первым шагом handler пытается вставить сообщение в <code>inbox_message</code>, где <code>messageId</code> — первичный ключ/unique key. ' +
            'Если событие уже обработано, INSERT отклоняется БД, бизнес-изменение не выполняется, а listener подтверждает offset. ' +
            'Для нового сообщения INSERT inbox и обновление проекции коммитятся одной транзакцией; при падении до <code>COMMIT</code> откатываются оба изменения, и Kafka повторяет доставку.</p>',
        diagram: function (host) {
            var u = new Uml(880, 330);
            u.box(20, 20, 210, 'Kafka topic', 'order-events', ['at-least-once'], 'spring');
            u.box(280, 20, 230, 'OrderEventConsumer', '@KafkaListener', ['+ onOrderCreated(record)'], 'spring');
            u.box(560, 20, 290, 'OrderEventHandler', '@Service @Transactional', ['+ handle(payload)', '1. INSERT inbox_message', '2. UPSERT order_projection'], 'spring');
            u.box(280, 150, 230, 'InboxMessageRepository', 'Spring Data', ['+ saveAndFlush(message)', '+ unique PK message_id'], 'iface');
            u.box(560, 150, 290, 'OrderProjectionRepository', 'Spring Data', ['+ save(projection)'], 'iface');
            u.box(280, 250, 230, 'InboxMessage', '@Entity · PK messageId', ['messageId — unique key', 'eventType, payload'], 'entity');
            u.box(560, 250, 290, 'OrderProjection', '@Entity', ['orderId, customerId, amount', 'status, updatedAt'], 'entity');
            u.arrow(230, 55, 280, 55, 'dep', 'consume');
            u.arrow(510, 55, 560, 55, 'dep', 'handle');
            u.arrow(395, 103, 395, 150, 'dep', '1. INSERT');
            u.arrow(705, 103, 705, 150, 'dep', '2. UPSERT');
            u.arrow(395, 203, 395, 250, 'dep', '');
            u.arrow(705, 203, 705, 250, 'dep', '');
            put(host, u, 'Дубль отклоняется уже на INSERT в inbox_message: до обновления бизнес-проекции дело не доходит.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-publish>publish OrderCreated</button>' +
                '<button class="btn" data-redeliver>redeliver last</button>' +
                '<label class="switch"><input type="checkbox" id="ibFail"><span class="track"></span>сбой consumer до COMMIT</label>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="tx-stage">' +
                '<div class="panel">' +
                '<h4>Kafka · order-events</h4>' +
                '<div class="metrics" id="ibStats"></div>' +
                '<div class="broker-stack" id="ibBroker"><div class="db-empty">сообщений нет</div></div>' +
                '</div>' +
                '<div class="panel tx-boundary" id="ibTx">' +
                '<div class="tx-head"><h4>Consumer transaction</h4><span class="tx-badge">@Transactional</span></div>' +
                '<div class="tx-tables">' +
                '<div class="db-card"><h5>inbox_message</h5><div class="table-scroll"><table class="db-table" id="ibInbox"><thead><tr><th>message_id</th><th>event</th></tr></thead><tbody></tbody></table></div><div class="db-empty" id="ibInboxEmpty">пусто</div></div>' +
                '<div class="db-card"><h5>order_projection</h5><div class="table-scroll"><table class="db-table" id="ibProjection"><thead><tr><th>order_id</th><th>amount</th><th>status</th></tr></thead><tbody></tbody></table></div><div class="db-empty" id="ibProjectionEmpty">пусто</div></div>' +
                '</div>' +
                '<div class="tx-state" id="ibTxState">idle</div>' +
                '</div>' +
                '</div>' +
                '<div id="ibTerm" style="margin-top:14px"></div>' +
                '<p class="hint">Нажмите <b>redeliver last</b>: consumer снова начнёт с INSERT в <code>inbox_message</code>, БД отклонит дубль по PK <code>message_id</code>, и проекция не изменится. ' +
                'Включите <b>сбой consumer до COMMIT</b> — inbox-запись и проекция откатятся, offset не закоммитится, и доставку можно повторить.</p>';
            var term = ctx.terminal('OrderEventHandler · inbox transaction');
            host.querySelector('#ibTerm').appendChild(term.node);
            var tx = host.querySelector('#ibTx'), txState = host.querySelector('#ibTxState');
            var brokerEl = host.querySelector('#ibBroker'), statsEl = host.querySelector('#ibStats');
            var inboxBody = host.querySelector('#ibInbox tbody'), projectionBody = host.querySelector('#ibProjection tbody');
            var inboxEmpty = host.querySelector('#ibInboxEmpty'), projectionEmpty = host.querySelector('#ibProjectionEmpty');
            var messages = [], inbox = {}, projections = {}, last = null, queue = [], busy = false;
            var received = 0, deduped = 0, committed = 0, epoch = 0;
            function short(id) { return String(id).slice(0, 8); }
            function setTx(state, text) {
                tx.classList.remove('active', 'committed', 'rolledback', 'duplicate');
                if (state) tx.classList.add(state);
                txState.textContent = text;
            }
            function renderStats() {
                function m(k, v, c) { return '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>'; }
                statsEl.innerHTML = m('received', received, '') + m('deduped', deduped, deduped ? 'warnc' : '') + m('committed', committed, committed ? 'good' : '');
            }
            function statusPill(status) {
                var cls = status === 'ACK' ? 'published' : status === 'DUPLICATE' ? 'dup' : status === 'RETRY' ? 'retry' : status === 'PROCESSING' ? 'busy' : 'pending';
                return '<span class="tx-pill ' + cls + '">' + esc(status) + '</span>';
            }
            function renderBroker() {
                if (!messages.length) { brokerEl.innerHTML = '<div class="db-empty">сообщений нет</div>'; return; }
                brokerEl.innerHTML = messages.slice().reverse().map(function (m) {
                    var rowCls = m.status === 'ACK' ? 'ok' : m.status === 'RETRY' ? 'err' : '';
                    return '<div class="broker-msg ' + rowCls + '">' +
                        '<div class="bm-top"><span class="bm-id">offset ' + m.offset + ' · ' + short(m.id) + '</span>' + statusPill(m.status) + '</div>' +
                        '<div class="bm-body">OrderCreated · order ' + short(m.orderId) + ' · ' + esc(m.amount) + '</div>' +
                        (m.attempts > 1 ? '<div class="bm-note">delivery attempt ' + m.attempts + '</div>' : '') +
                        '</div>';
                }).join('');
            }
            function renderInbox() {
                var inboxRows = Object.keys(inbox).map(function (k) {
                    var m = inbox[k];
                    return '<tr><td>' + esc(short(m.messageId)) + '</td><td>' + esc(m.type) + '</td></tr>';
                });
                inboxBody.innerHTML = inboxRows.join('');
                inboxEmpty.hidden = inboxRows.length > 0;

                var projectionRows = Object.keys(projections).map(function (k) {
                    var p = projections[k];
                    return '<tr><td>' + esc(short(p.orderId)) + '</td><td>' + esc(p.amount) + '</td><td><span class="tx-pill created">' + esc(p.status) + '</span></td></tr>';
                });
                projectionBody.innerHTML = projectionRows.join('');
                projectionEmpty.hidden = projectionRows.length > 0;
            }
            function drain() {
                if (busy || !queue.length) return;
                deliver(queue.shift());
            }
            function deliver(msg) {
                busy = true;
                var myEpoch = epoch;
                msg.status = 'PROCESSING';
                msg.attempts++;
                renderBroker();
                term.info('@KafkaListener received messageId=' + short(msg.id) + ' offset=' + msg.offset, 'OrderEventConsumer');
                setTx('active', 'BEGIN · INSERT inbox_message первым');
                term.info('BEGIN', 'OrderEventHandler');
                term.info('INSERT INTO inbox_message (message_id=' + short(msg.id) + ')', 'OrderEventHandler');
                ctx.later(320, function () {
                    if (myEpoch !== epoch) return;
                    if (inbox[msg.id]) {
                        msg.status = 'DUPLICATE';
                        deduped++;
                        busy = false;
                        renderBroker(); renderStats();
                        setTx('duplicate', 'DUPLICATE KEY · INSERT отклонён');
                        term.error('duplicate key value violates unique constraint "inbox_message_pkey"', 'OrderEventHandler');
                        term.warn('offset acknowledged; order_projection не изменён', 'OrderEventConsumer');
                        drain();
                        return;
                    }
                    inbox[msg.id] = { messageId: msg.id, orderId: msg.orderId, type: 'OrderCreated' };
                    renderInbox();
                    term.ok('INSERT inbox_message → OK: message_id новый, барьер пройден', 'OrderEventHandler');
                    ctx.later(280, function () {
                        if (myEpoch !== epoch) return;
                        projections[msg.orderId] = { orderId: msg.orderId, amount: msg.amount, status: 'CREATED' };
                        renderInbox();
                        term.info('UPSERT order_projection (order_id=' + short(msg.orderId) + ')', 'OrderEventHandler');
                        ctx.later(430, function () {
                            if (myEpoch !== epoch) return;
                            if (host.querySelector('#ibFail').checked) {
                                delete inbox[msg.id]; delete projections[msg.orderId]; renderInbox();
                                msg.status = 'RETRY'; busy = false;
                                renderBroker(); setTx('rolledback', 'ROLLED BACK · consumer threw');
                                term.error('RuntimeException до COMMIT → ROLLBACK; offset не закоммичен', 'OrderEventHandler');
                                term.warn('Kafka доставит сообщение повторно — нажмите redeliver last', 'OrderEventConsumer');
                            } else {
                                msg.status = 'ACK'; committed++; busy = false;
                                renderBroker(); renderStats();
                                setTx('committed', 'COMMITTED · inbox + projection');
                                term.ok('COMMIT: inbox_message + order_projection; offset acknowledged', 'OrderEventHandler');
                            }
                            drain();
                        });
                    });
                });
            }
            function publish() {
                var msg = { id: ctx.uuid(), orderId: ctx.uuid(), amount: (49 + Math.floor(Math.random() * 50)) + '.00', status: 'READY', attempts: 0, offset: messages.length };
                var myEpoch = epoch;
                messages.push(msg); last = msg; received++;
                renderBroker(); renderStats();
                term.info('producer: OrderCreated offset=' + msg.offset + ' key=' + short(msg.orderId), 'Kafka');
                ctx.later(380, function () {
                    if (myEpoch !== epoch) return;
                    queue.push(msg); drain();
                });
            }
            function redeliver() {
                if (!last) { term.warn('сначала опубликуйте сообщение', 'Kafka'); return; }
                if (busy) { term.warn('consumer ещё обрабатывает предыдущее сообщение', 'Kafka'); return; }
                term.info('broker redelivery: messageId=' + short(last.id) + ' (at-least-once)', 'Kafka');
                queue.push(last); drain();
            }
            function clearAll() {
                epoch++;
                messages = []; inbox = {}; projections = {}; last = null; queue = []; busy = false;
                received = deduped = committed = 0;
                renderBroker(); renderInbox(); renderStats(); setTx('', 'idle');
                term.clear();
            }
            host.querySelector('[data-publish]').addEventListener('click', publish);
            host.querySelector('[data-redeliver]').addEventListener('click', redeliver);
            host.querySelector('[data-clear]').addEventListener('click', clearAll);
            renderBroker(); renderInbox(); renderStats();
        },
        code: [
            { file: 'OrderEventHandler.java', pkg: 'baileyes.eyes.transactionalinbox.service', src:
                    `package baileyes.eyes.transactionalinbox.service;

import baileyes.eyes.transactionalinbox.entity.InboxMessage;
import baileyes.eyes.transactionalinbox.entity.OrderProjection;
import baileyes.eyes.transactionalinbox.event.OrderCreatedEvent;
import baileyes.eyes.transactionalinbox.exception.DuplicateInboxMessageException;
import baileyes.eyes.transactionalinbox.repository.InboxMessageRepository;
import baileyes.eyes.transactionalinbox.repository.OrderProjectionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderEventHandler {

    private final InboxMessageRepository inboxMessageRepository;
    private final OrderProjectionRepository orderProjectionRepository;
    private final ObjectMapper objectMapper;

    /**
     * Inbox-запись вставляется первой. Первичный ключ message_id — барьер
     * идемпотентности: повторный INSERT БД отклонит, и бизнес-изменение
     * выполняться не будет. Для нового сообщения INSERT inbox и обновление
     * проекции коммитятся одной транзакцией.
     */
    @Transactional
    public void handle(String payload) {
        OrderCreatedEvent event = read(payload);
        String messageId = event.getEventId().toString();

        InboxMessage message = new InboxMessage();
        message.setMessageId(messageId);
        message.setAggregateId(event.getOrderId());
        message.setEventType("OrderCreated");
        message.setPayload(payload);
        message.setReceivedAt(Instant.now());

        try {
            // saveAndFlush заставляет БД выполнить INSERT сразу,
            // чтобы unique violation проявился до записи проекции.
            inboxMessageRepository.saveAndFlush(message);
        } catch (DataIntegrityViolationException e) {
            throw new DuplicateInboxMessageException(messageId, e);
        }

        OrderProjection projection = new OrderProjection();
        projection.setOrderId(event.getOrderId());
        projection.setCustomerId(event.getCustomerId());
        projection.setAmount(event.getAmount());
        projection.setStatus("CREATED");
        projection.setUpdatedAt(Instant.now());
        orderProjectionRepository.save(projection);

        log.info("Message {} applied atomically with order projection {}",
            messageId, event.getOrderId());
    }

    private OrderCreatedEvent read(String payload) {
        try {
            return objectMapper.readValue(payload, OrderCreatedEvent.class);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Cannot deserialize OrderCreatedEvent", e);
        }
    }
}
` },
            { file: 'OrderEventConsumer.java', pkg: 'baileyes.eyes.transactionalinbox.listener', src:
                    `package baileyes.eyes.transactionalinbox.listener;

import baileyes.eyes.transactionalinbox.exception.DuplicateInboxMessageException;
import baileyes.eyes.transactionalinbox.service.OrderEventHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderEventConsumer {

    private final OrderEventHandler orderEventHandler;

    /**
     * Offset коммитится после успешного возврата из listener.
     * Дубликат — ожидаемый исход at-least-once: его ловим и подтверждаем offset.
     * Любая другая ошибка пробрасывается — Kafka повторит доставку.
     */
    @KafkaListener(topics = "order-events", groupId = "order-inbox")
    public void onOrderCreated(ConsumerRecord<String, String> record) {
        try {
            orderEventHandler.handle(record.value());
            log.info("Kafka message applied: partition={}, offset={}",
                record.partition(), record.offset());
        } catch (DuplicateInboxMessageException e) {
            log.info("Duplicate message {} skipped: partition={}, offset={}",
                e.getMessageId(), record.partition(), record.offset());
        }
    }
}
` },
            { file: 'DuplicateInboxMessageException.java', pkg: 'baileyes.eyes.transactionalinbox.exception', src:
                    `package baileyes.eyes.transactionalinbox.exception;

import lombok.Getter;

@Getter
public class DuplicateInboxMessageException extends RuntimeException {

    private final String messageId;

    public DuplicateInboxMessageException(String messageId, Throwable cause) {
        super("Message " + messageId + " already exists in inbox_message", cause);
        this.messageId = messageId;
    }
}
` },
            { file: 'InboxMessage.java', pkg: 'baileyes.eyes.transactionalinbox.entity', src:
                    `package baileyes.eyes.transactionalinbox.entity;

import java.time.Instant;
import java.util.UUID;
import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.Id;
import javax.persistence.Lob;
import javax.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "inbox_message")
@Getter
@Setter
@NoArgsConstructor
public class InboxMessage {

    /**
     * ID события из outbox. Первичный ключ одновременно является
     * ключом идемпотентности: повторная вставка невозможна.
     */
    @Id
    @Column(name = "message_id", nullable = false, updatable = false)
    private String messageId;

    @Column(name = "aggregate_id", nullable = false)
    private UUID aggregateId;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Lob
    @Column(nullable = false)
    private String payload;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;
}
` }
        ]
    });

})(window.App);

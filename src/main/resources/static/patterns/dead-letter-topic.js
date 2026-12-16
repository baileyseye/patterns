/* ==========================================================================
   Паттерн: dead-letter-topic
   Загружается по требованию из app.js (роутинг #/dead-letter-topic)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 18. DEAD LETTER TOPIC ===== */
    App.registerPattern('dead-letter-topic', {
        title: 'Dead Letter Topic', subtitle: 'Poison message → retries в consumer → orders.DLT → replay', category: 'reliability',
        javaClasses: ['KafkaConsumerConfig', 'OrderListener', 'DlqListener', 'DlqReplayService', 'OrderEvent'],
        essence: '<p><strong>Dead Letter Topic</strong> не даёт «ядовитому» сообщению блокировать partition навсегда. ' +
            '<code>DefaultErrorHandler</code> делает несколько повторных попыток, после чего <code>DeadLetterPublishingRecoverer</code> отправляет запись в <code>orders.DLT</code>. ' +
            'DLT — это карантин: ошибку можно разобрать, исправить и вручную вернуть сообщение в основной топик. Важно не глотать сообщение молча и хранить причину ошибки/заголовки.</p>',
        diagram: function (host) {
            var u = new Uml(880, 270);
            u.box(20, 20, 210, 'orders', 'topic · partition 0', ['normal + poison'], 'spring');
            u.box(280, 20, 240, 'OrderListener', '@KafkaListener', ['+ onOrder(record)', 'throws exception'], 'spring');
            u.box(580, 20, 270, 'DefaultErrorHandler', 'FixedBackOff(1s, 2)', ['+ retry 2 times', '+ recoverer'], 'spring');
            u.box(580, 160, 270, 'DeadLetterPublishingRecoverer', 'DLT recoverer', ['→ orders.DLT'], 'spring');
            u.box(280, 160, 240, 'DlqListener', '@KafkaListener', ['+ onDeadLetter(record)'], 'spring');
            u.box(20, 160, 210, 'DlqReplayService', '@Service', ['+ replay(deadLetter)'], 'spring');
            u.arrow(230, 55, 280, 55, 'dep', 'consume');
            u.arrow(520, 55, 580, 55, 'dep', 'error');
            u.arrow(715, 88, 715, 160, 'dep', 'after retries');
            u.arrow(580, 190, 520, 190, 'dep', 'monitor');
            u.arrow(280, 190, 230, 190, 'dep', 'replay');
            u.arrow(125, 160, 125, 88, 'dep', 'back to orders', 0, -7);
            put(host, u, 'DLT — терминальный карантин, а не бесконечный retry. Replay должен быть осознанной операцией.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-publish>publish normal</button>' +
                '<button class="btn" data-poison>publish poison</button>' +
                '<button class="btn" data-replay>replay DLT (fixed)</button>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="broker" id="dlqBroker" style="grid-template-columns:1fr 1fr 1fr">' +
                '<div class="part" data-col="main"><div class="ph"><span>orders · p0</span><span data-cnt>0</span></div><div data-list></div></div>' +
                '<div class="part" data-col="consumer"><div class="ph"><span>OrderListener</span><span data-cnt>idle</span></div><div id="dlqConsumer" class="data-out">—</div></div>' +
                '<div class="part" data-col="dlt"><div class="ph"><span>orders.DLT</span><span data-cnt>0</span></div><div data-list></div></div>' +
                '</div>' +
                '<div class="two-col" style="margin-top:14px"><div class="panel"><h4>DLT payload</h4><div class="data-out" id="dlqOut">—</div></div><div id="dlqTerm"></div></div>';
            var term = ctx.terminal('OrderListener · DefaultErrorHandler · DLT');
            host.querySelector('#dlqTerm').appendChild(term.node);
            var broker = host.querySelector('#dlqBroker');
            var mainCol = broker.querySelector('[data-col="main"]'), dltCol = broker.querySelector('[data-col="dlt"]');
            var consumerEl = host.querySelector('#dlqConsumer'), outEl = host.querySelector('#dlqOut');
            var mainQueue = [], dlt = [], busy = false, epoch = 0, processed = 0;
            function short(id) { return String(id).slice(0, 8); }
            function renderQueue(col, items, emptyText) {
                var list = col.querySelector('[data-list]');
                col.querySelector('[data-cnt]').textContent = items.length;
                list.innerHTML = items.length
                    ? items.map(function (m) { return '<div class="msg">offset ' + m.offset + ' · ' + short(m.id) + ' · ' + m.payload + '</div>'; }).join('')
                    : '<div class="db-empty">' + emptyText + '</div>';
            }
            function render() {
                renderQueue(mainCol, mainQueue, 'пусто');
                renderQueue(dltCol, dlt, 'пусто');
                if (!busy) consumerEl.textContent = 'idle';
            }
            function complete() {
                busy = false;
                render();
                drain();
            }
            function process(msg) {
                if (epoch !== msg.epoch) return;
                if (!msg.poison) {
                    consumerEl.textContent = 'processing ' + short(msg.id) + '…';
                    term.info('Received order key=' + short(msg.id) + ' offset=' + msg.offset, 'OrderListener');
                    ctx.later(420, function () {
                        if (epoch !== msg.epoch) return;
                        processed++;
                        term.ok('Order ' + short(msg.id) + ' processed', 'OrderListener');
                        complete();
                    });
                    return;
                }
                var attempt = 0;
                function tryOnce() {
                    if (epoch !== msg.epoch) return;
                    attempt++;
                    consumerEl.innerHTML = '<span style="color:var(--warn)">poison ' + short(msg.id) + '</span><br>attempt ' + attempt + '/3';
                    term.warn('Attempt ' + attempt + '/3 failed: IllegalStateException: poison message', 'OrderListener');
                    if (attempt < 3) {
                        ctx.later(650, tryOnce);
                    } else {
                        dlt.push(msg);
                        outEl.innerHTML = '<span class="seg d1">' + esc(msg.payload) + '</span><br><span style="color:var(--faint);font-size:10px">reason: IllegalStateException · original offset ' + msg.offset + '</span>';
                        term.error('DLT: ' + short(msg.id) + ' → orders.DLT after 3 attempts', 'DeadLetterPublishingRecoverer');
                        consumerEl.textContent = 'idle · partition unblocked';
                        complete();
                    }
                }
                term.info('Received poison key=' + short(msg.id) + ' offset=' + msg.offset, 'OrderListener');
                tryOnce();
            }
            function drain() {
                if (busy || !mainQueue.length) return;
                busy = true;
                process(mainQueue.shift());
            }
            function publish(poison) {
                var msg = { id: ctx.uuid(), offset: processed + mainQueue.length + dlt.length, payload: poison ? '{"poison":true}' : '{"order":"ok"}', poison: poison, epoch: epoch };
                mainQueue.push(msg);
                render();
                term.info('produced ' + (poison ? 'poison' : 'normal') + ' message offset=' + msg.offset, 'Kafka');
                drain();
            }
            function replay() {
                if (!dlt.length) { term.warn('DLT пуст — нечего восстанавливать', 'DlqReplayService'); return; }
                var msg = dlt.shift();
                msg.poison = false;
                msg.epoch = epoch;
                mainQueue.push(msg);
                outEl.textContent = '—';
                render();
                term.ok('replayed DLT message ' + short(msg.id) + ' → orders (fixed)', 'DlqReplayService');
                drain();
            }
            function clearAll() {
                epoch++;
                mainQueue = []; dlt = []; busy = false; processed = 0;
                consumerEl.textContent = 'idle'; outEl.textContent = '—';
                render(); term.clear();
            }
            host.querySelector('[data-publish]').addEventListener('click', function () { publish(false); });
            host.querySelector('[data-poison]').addEventListener('click', function () { publish(true); });
            host.querySelector('[data-replay]').addEventListener('click', replay);
            host.querySelector('[data-clear]').addEventListener('click', clearAll);
            render();
        },
        code: [
            { file: 'KafkaConsumerConfig.java', pkg: 'baileyes.eyes.deadletter.config', src:
                    `package baileyes.eyes.deadletter.config;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

@Configuration
public class KafkaConsumerConfig {

    public static final String ORDERS_TOPIC = "orders";
    public static final String DLT_TOPIC = "orders.DLT";

    /**
     * Ошибка обрабатывается в consumer-потоке: 2 повтора с паузой 1 с,
     * затем DeadLetterPublishingRecoverer отправляет запись в orders.DLT.
     */
    @Bean
    public DefaultErrorHandler errorHandler(KafkaTemplate<String, String> kafkaTemplate) {
        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(
            kafkaTemplate,
            (ConsumerRecord<?, ?> record, Exception ex) ->
                new TopicPartition(DLT_TOPIC, record.partition())
        );

        return new DefaultErrorHandler(recoverer, new FixedBackOff(1000L, 2L));
    }
}
` },
            { file: 'OrderListener.java', pkg: 'baileyes.eyes.deadletter.listener', src:
                    `package baileyes.eyes.deadletter.listener;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class OrderListener {

    @KafkaListener(topics = "orders", groupId = "order-dlq")
    public void onOrder(ConsumerRecord<String, String> record) {
        log.info("Received order key={}, partition={}, offset={}",
            record.key(), record.partition(), record.offset());

        if (record.value().contains("\\"poison\\":true")) {
            throw new IllegalStateException("Poison message: " + record.key());
        }

        log.info("Order {} processed", record.key());
    }
}
` },
            { file: 'DlqReplayService.java', pkg: 'baileyes.eyes.deadletter.service', src:
                    `package baileyes.eyes.deadletter.service;

import baileyes.eyes.deadletter.config.KafkaConsumerConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class DlqReplayService {

    private final KafkaTemplate<String, String> kafkaTemplate;

    /**
     * Ручной replay после исправления причины: возвращаем сообщение
     * из DLT в основной топик с тем же ключом.
     */
    public void replay(ConsumerRecord<String, String> deadLetter) {
        kafkaTemplate.send(
            KafkaConsumerConfig.ORDERS_TOPIC,
            deadLetter.key(),
            deadLetter.value()
        );
        log.info("Replayed DLT message key={} back to {}",
            deadLetter.key(), KafkaConsumerConfig.ORDERS_TOPIC);
    }
}
` }
        ]
    });

})(window.App);

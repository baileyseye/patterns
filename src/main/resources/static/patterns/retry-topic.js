/* ==========================================================================
   Паттерн: retry-topic
   Загружается по требованию из app.js (роутинг #/retry-topic)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 19. RETRY TOPIC ===== */
    App.registerPattern('retry-topic', {
        title: 'Retry Topic', subtitle: 'Non-blocking retries: orders → retry-0/1/2 → orders.DLT', category: 'reliability',
        javaClasses: ['OrderListener', 'OrderEvent'],
        essence: '<p><strong>Retry Topic</strong> — это неблокирующий retry для Kafka. Вместо <code>Thread.sleep()</code> внутри consumer-потока сообщение перекладывается в отдельный topic на нужную задержку: ' +
            '<code>orders-retry-0</code>, <code>orders-retry-1</code>, <code>orders-retry-2</code>. Основной partition продолжает обрабатывать другие сообщения. ' +
            'Когда попытки закончились, сообщение уходит в <code>orders.DLT</code>. Spring Kafka умеет создавать эту цепочку через <code>@RetryableTopic</code>.</p>',
        diagram: function (host) {
            var u = new Uml(880, 260);
            u.box(20, 20, 200, 'orders', 'main topic', ['partition 0'], 'spring');
            u.box(280, 20, 230, 'OrderListener', '@RetryableTopic', ['attempts = 4', 'backoff 1s × 2'], 'spring');
            u.box(570, 20, 290, 'orders-retry-0/1/2', 'retry topics', ['delays 1s / 2s / 4s', 'non-blocking'], 'spring');
            u.box(20, 160, 200, 'main consumer', 'continues', ['processes other messages'], 'spring');
            u.box(280, 160, 230, '@DltHandler', 'terminal', ['orders.DLT'], 'spring');
            u.box(570, 160, 290, 'orders.DLT', 'dead letter topic', ['manual replay / alerting'], 'spring');
            u.arrow(220, 55, 280, 55, 'dep', 'consume');
            u.arrow(510, 55, 570, 55, 'dep', 'on failure');
            u.arrow(715, 88, 715, 160, 'dep', 'after attempts');
            u.arrow(570, 190, 510, 190, 'dep', '');
            u.arrow(280, 190, 220, 190, 'dep', '');
            u.arrow(120, 88, 120, 160, 'dep', 'no blocking');
            put(host, u, 'Retry topic держит задержку в Kafka, а не в памяти consumer-потока.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-poison>publish poison</button>' +
                '<button class="btn" data-normal>publish normal</button>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="panel" style="position:relative;overflow:visible"><h4>Non-blocking retry chain</h4>' +
                '<div class="pipe" id="rtPipe">' +
                '<div class="capsule" id="rtCap">order</div>' +
                '<div class="pipe-node" data-node="0"><div class="ord">main</div><div class="nm">orders</div><div class="st" data-st>idle</div></div>' +
                '<div class="pipe-arrow"><svg width="42" height="16"><path d="M0,8 H34" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M32,3 L41,8 L32,13" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></div>' +
                '<div class="pipe-node" data-node="1"><div class="ord">delay 1s</div><div class="nm">orders-retry-0</div><div class="st" data-st>idle</div></div>' +
                '<div class="pipe-arrow"><svg width="42" height="16"><path d="M0,8 H34" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M32,3 L41,8 L32,13" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></div>' +
                '<div class="pipe-node" data-node="2"><div class="ord">delay 2s</div><div class="nm">orders-retry-1</div><div class="st" data-st>idle</div></div>' +
                '<div class="pipe-arrow"><svg width="42" height="16"><path d="M0,8 H34" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M32,3 L41,8 L32,13" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></div>' +
                '<div class="pipe-node" data-node="3"><div class="ord">delay 4s</div><div class="nm">orders-retry-2</div><div class="st" data-st>idle</div></div>' +
                '<div class="pipe-arrow"><svg width="42" height="16"><path d="M0,8 H34" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M32,3 L41,8 L32,13" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></div>' +
                '<div class="pipe-node" data-node="4"><div class="ord">terminal</div><div class="nm">orders.DLT</div><div class="st" data-st>idle</div></div>' +
                '</div>' +
                '<div class="order-note"><span class="tag">@RetryableTopic</span> attempts=4 · SUFFIX_WITH_INDEX_VALUE · dltTopicSuffix=".DLT"</div>' +
                '</div>' +
                '<div class="two-col" style="margin-top:14px"><div class="panel"><h4>Main consumer</h4><div class="data-out" id="rtMain">—</div></div><div id="rtTerm"></div></div>';
            var term = ctx.terminal('OrderListener · retry topics');
            host.querySelector('#rtTerm').appendChild(term.node);
            var pipe = host.querySelector('#rtPipe'), cap = host.querySelector('#rtCap'), mainOut = host.querySelector('#rtMain');
            var nodes = Array.prototype.slice.call(pipe.querySelectorAll('.pipe-node'));
            var epoch = 0, normalCount = 0;
            function short(id) { return String(id).slice(0, 8); }
            function setSt(i, txt, cls) {
                var n = nodes[i]; if (!n) return;
                n.querySelector('[data-st]').textContent = txt;
                n.classList.remove('lit', 'done');
                if (cls) n.classList.add(cls);
            }
            function moveTo(i) {
                var n = nodes[i]; if (!n) return;
                cap.classList.add('fly');
                cap.style.left = (n.offsetLeft + n.offsetWidth / 2 - cap.offsetWidth / 2) + 'px';
            }
            function reset() {
                epoch++;
                nodes.forEach(function (_, i) { setSt(i, 'idle'); });
                cap.classList.remove('fly');
                mainOut.textContent = '—';
            }
            function publishNormal() {
                normalCount++;
                var id = ctx.uuid();
                mainOut.innerHTML = '<span class="seg b">order-' + short(id) + ' processed</span>';
                term.ok('main consumer processed order-' + short(id) + ' · normal', 'OrderListener');
            }
            function publishPoison() {
                var id = ctx.uuid();
                reset();
                var myEpoch = epoch;
                cap.textContent = 'poison · ' + short(id);
                term.info('produced poison order-' + short(id) + ' → orders', 'Kafka');
                ctx.later(60, function () { moveTo(0); });
                setSt(0, 'processing…', 'lit');
                ctx.later(500, function () {
                    if (myEpoch !== epoch) return;
                    setSt(0, 'failed', '');
                    term.warn('attempt 1 failed: IllegalStateException → orders-retry-0 (1s)', 'OrderListener');
                    moveTo(1); setSt(1, 'waiting 1s', 'lit');
                    ctx.later(350, function () {
                        if (myEpoch !== epoch) return;
                        publishNormal();
                        term.ok('main consumer is free: processed another order while poison is in retry-0', 'OrderListener');
                    });
                    ctx.later(900, function () {
                        if (myEpoch !== epoch) return;
                        setSt(1, 'failed', '');
                        term.warn('attempt 2 failed → orders-retry-1 (2s)', 'OrderListener');
                        moveTo(2); setSt(2, 'waiting 2s', 'lit');
                    });
                    ctx.later(1900, function () {
                        if (myEpoch !== epoch) return;
                        setSt(2, 'failed', '');
                        term.warn('attempt 3 failed → orders-retry-2 (4s)', 'OrderListener');
                        moveTo(3); setSt(3, 'waiting 4s', 'lit');
                    });
                    ctx.later(3300, function () {
                        if (myEpoch !== epoch) return;
                        setSt(3, 'failed', '');
                        term.error('all attempts exhausted → orders.DLT', 'OrderListener');
                        moveTo(4); setSt(4, 'DLT', 'done');
                        cap.textContent = 'DLT · ' + short(id);
                    });
                });
            }
            host.querySelector('[data-poison]').addEventListener('click', publishPoison);
            host.querySelector('[data-normal]').addEventListener('click', publishNormal);
            host.querySelector('[data-clear]').addEventListener('click', function () { reset(); term.clear(); });
            ctx.later(80, function () { moveTo(0); });
        },
        code: [
            { file: 'OrderListener.java', pkg: 'baileyes.eyes.retrytopic.listener', src:
                    `package baileyes.eyes.retrytopic.listener;

import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.DltHandler;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.retrytopic.TopicSuffixingStrategy;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class OrderListener {

    /**
     * Spring Kafka создаёт цепочку неблокирующих retry-топиков:
     * orders -> orders-retry-0 -> orders-retry-1 -> orders-retry-2 -> orders.DLT.
     * Основной consumer-поток не спит между попытками.
     */
    @RetryableTopic(
        attempts = "4",
        backoff = @Backoff(delay = 1000, multiplier = 2.0, maxDelay = 8000),
        topicSuffixingStrategy = TopicSuffixingStrategy.SUFFIX_WITH_INDEX_VALUE,
        dltTopicSuffix = ".DLT",
        autoCreateTopics = "true"
    )
    @KafkaListener(topics = "orders", groupId = "order-retry-topic")
    public void onOrder(ConsumerRecord<String, String> record) {
        log.info("Processing order key={}, attempt topic={}",
            record.key(), record.topic());

        if (record.value().contains("\\"poison\\":true")) {
            throw new IllegalStateException("Poison message: " + record.key());
        }

        log.info("Order {} processed", record.key());
    }

    @DltHandler
    public void onDlt(ConsumerRecord<String, String> record) {
        log.error("DLT after all retries: key={}, value={}",
            record.key(), record.value());
    }
}
` },
            { file: 'OrderEvent.java', pkg: 'baileyes.eyes.retrytopic.dto', src:
                    `package baileyes.eyes.retrytopic.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class OrderEvent {

    private String orderId;
    private String payload;
    private boolean poison;
}
` }
        ]
    });

})(window.App);

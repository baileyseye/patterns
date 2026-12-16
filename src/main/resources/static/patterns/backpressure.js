/* ==========================================================================
   Паттерн: backpressure
   Загружается по требованию из app.js (роутинг #/backpressure)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 20. BACKPRESSURE ===== */
    App.registerPattern('backpressure', {
        title: 'Backpressure', subtitle: 'Bounded queue + rejection policy: Abort / CallerRuns / Discard', category: 'reliability',
        javaClasses: ['BackpressureProperties', 'ExecutorConfig', 'BoundedQueueService', 'BackpressureController', 'SubmitResult'],
        essence: '<p><strong>Backpressure</strong> — это способ сказать продюсеру «медленнее», когда consumer не успевает. ' +
            'Bounded queue + ограниченный pool не дают памяти и latency расти бесконечно. Когда очередь заполнена, политика выбирает судьбу задачи: ' +
            '<code>AbortPolicy</code> → <code>429/503</code>, <code>CallerRunsPolicy</code> → продюсер выполняет задачу сам, <code>DiscardOldestPolicy</code> → выбрасывает старую задачу. ' +
            'Главное — метрика глубины очереди и явный ответ клиенту, а не молчаливое накопление.</p>',
        diagram: function (host) {
            var u = new Uml(880, 250);
            u.box(20, 20, 230, 'BackpressureController', '@RestController', ['+ POST /api/jobs', '202 / 429 / Retry-After'], 'spring');
            u.box(300, 20, 240, 'BoundedQueueService', '@Service', ['+ submit(jobId)', '+ queueSize()'], 'spring');
            u.box(590, 20, 260, 'ThreadPoolExecutor', 'core=2 · max=2', ['ArrayBlockingQueue(8)', 'AbortPolicy'], 'spring');
            u.box(300, 150, 240, 'BackpressureProperties', '@ConfigurationProperties', ['queueCapacity = 8', 'processingDelayMs = 800'], 'entity');
            u.box(590, 150, 260, 'RejectedExecutionException', 'queue full', ['→ HTTP 429', 'Retry-After: 1'], 'entity');
            u.arrow(250, 55, 300, 55, 'dep', 'submit');
            u.arrow(540, 55, 590, 55, 'dep', 'execute');
            u.arrow(420, 88, 420, 150, 'dep', 'config');
            u.arrow(540, 190, 590, 190, 'dep', 'full');
            put(host, u, 'Очередь ограничена — это и есть backpressure. Без границы отказ откладывается до OOM.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-burst>отправить 20 задач</button>' +
                '<button class="btn" data-one>отправить 1 задачу</button>' +
                '<div class="field"><span class="lbl">rejection policy</span><select id="bpPolicy">' +
                '<option value="abort">AbortPolicy</option>' +
                '<option value="caller">CallerRunsPolicy</option>' +
                '<option value="oldest">DiscardOldestPolicy</option>' +
                '<option value="discard">DiscardPolicy</option>' +
                '</select></div>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="rl-stage">' +
                '<div class="panel"><h4>Bounded queue · capacity 8 · workers 2</h4>' +
                '<div class="queue-grid" id="bpQueue"></div><div class="metrics" id="bpStats"></div></div>' +
                '<div class="panel"><h4>HTTP / executor</h4><div class="rl-status" id="bpStatus">idle</div>' +
                '<div class="data-out" id="bpOut" style="margin-top:10px">—</div><div id="bpTerm" style="margin-top:12px"></div></div>' +
                '</div>';
            var term = ctx.terminal('BackpressureController · ThreadPoolExecutor');
            host.querySelector('#bpTerm').appendChild(term.node);
            var capacity = 8, workers = 2;
            var queueEl = host.querySelector('#bpQueue'), statsEl = host.querySelector('#bpStats');
            var statusEl = host.querySelector('#bpStatus'), outEl = host.querySelector('#bpOut');
            var active = 0, queue = [], accepted = 0, rejected = 0, dropped = 0, processed = 0, epoch = 0;
            function policy() { return host.querySelector('#bpPolicy').value; }
            function metric(k, v, c) { return '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>'; }
            function render() {
                var slots = '';
                for (var i = 0; i < capacity; i++) {
                    var filled = i < queue.length;
                    slots += '<div class="qslot' + (filled ? ' filled' : '') + '">' + (filled ? queue[i].replace('job-', 'J') : '·') + '</div>';
                }
                queueEl.innerHTML = slots;
                statsEl.innerHTML =
                    metric('accepted', accepted, 'good') +
                    metric('processed', processed, processed ? 'good' : '') +
                    metric('rejected', rejected, rejected ? 'bad' : '') +
                    metric('dropped', dropped, dropped ? 'warnc' : '') +
                    metric('queue', queue.length + '/' + capacity, queue.length >= capacity ? 'warnc' : '') +
                    metric('active', active + '/' + workers, active === workers ? 'warnc' : '');
            }
            function finish(jobId) {
                active--;
                processed++;
                term.ok('worker finished ' + jobId, 'ThreadPoolExecutor');
                if (queue.length) {
                    var next = queue.shift();
                    start(next);
                }
                render();
            }
            function start(jobId) {
                active++;
                render();
                term.info('worker start ' + jobId + ' · active=' + active, 'ThreadPoolExecutor');
                var myEpoch = epoch;
                ctx.later(900, function () {
                    if (myEpoch !== epoch) return;
                    finish(jobId);
                });
            }
            function enqueue(jobId) {
                if (active < workers) {
                    accepted++;
                    statusEl.textContent = '202 Accepted · worker started';
                    statusEl.className = 'rl-status ok';
                    outEl.innerHTML = '<span class="status-badge s-2xx">202</span> ' + jobId + ' accepted';
                    start(jobId);
                    render();
                    return;
                }
                if (queue.length < capacity) {
                    accepted++;
                    queue.push(jobId);
                    statusEl.textContent = '202 Accepted · queued';
                    statusEl.className = 'rl-status ok';
                    outEl.innerHTML = '<span class="status-badge s-2xx">202</span> ' + jobId + ' queued · depth=' + queue.length;
                    term.info('enqueued ' + jobId + ' · queue=' + queue.length + '/' + capacity, 'ThreadPoolExecutor');
                    render();
                    return;
                }
                var p = policy();
                if (p === 'abort') {
                    rejected++;
                    statusEl.textContent = '429 Too Many Requests · queue full';
                    statusEl.className = 'rl-status err';
                    outEl.innerHTML = '<span class="status-badge s-4xx">429</span> ' + jobId + ' rejected · Retry-After: 1';
                    term.error('RejectedExecutionException: queue full → ' + jobId, 'ThreadPoolExecutor');
                } else if (p === 'caller') {
                    accepted++;
                    statusEl.textContent = 'CallerRunsPolicy · producer executes task inline';
                    statusEl.className = 'rl-status';
                    outEl.innerHTML = '<span class="status-badge s-2xx">202</span> ' + jobId + ' executed by caller thread';
                    term.warn('CallerRunsPolicy: producer thread runs ' + jobId + ' inline', 'ThreadPoolExecutor');
                } else if (p === 'oldest') {
                    var droppedJob = queue.shift();
                    queue.push(jobId);
                    accepted++; dropped++;
                    statusEl.textContent = 'DiscardOldestPolicy · dropped ' + droppedJob;
                    statusEl.className = 'rl-status';
                    outEl.innerHTML = '<span class="status-badge s-2xx">202</span> ' + jobId + ' accepted · dropped ' + droppedJob;
                    term.warn('DiscardOldestPolicy: dropped ' + droppedJob + ', enqueued ' + jobId, 'ThreadPoolExecutor');
                } else {
                    dropped++;
                    statusEl.textContent = 'DiscardPolicy · new task dropped';
                    statusEl.className = 'rl-status err';
                    outEl.innerHTML = '<span class="status-badge s-4xx">DROP</span> ' + jobId + ' silently discarded';
                    term.warn('DiscardPolicy: dropped new ' + jobId, 'ThreadPoolExecutor');
                }
                render();
            }
            function burst() {
                var myEpoch = epoch;
                for (var i = 0; i < 20; i++) {
                    (function (n) {
                        ctx.later(n * 10, function () {
                            if (myEpoch !== epoch) return;
                            enqueue('job-' + n);
                        });
                    })(i);
                }
                term.info('producer burst: 20 jobs', 'Kafka');
            }
            function clearAll() {
                epoch++;
                active = 0; queue = []; accepted = 0; rejected = 0; dropped = 0; processed = 0;
                statusEl.textContent = 'idle'; statusEl.className = 'rl-status'; outEl.textContent = '—';
                render(); term.clear();
            }
            host.querySelector('[data-burst]').addEventListener('click', burst);
            host.querySelector('[data-one]').addEventListener('click', function () { enqueue('job-' + (accepted + rejected + dropped + 1)); });
            host.querySelector('[data-clear]').addEventListener('click', clearAll);
            render();
        },
        code: [
            { file: 'BoundedQueueService.java', pkg: 'baileyes.eyes.backpressure.service', src:
                    `package baileyes.eyes.backpressure.service;

import baileyes.eyes.backpressure.config.BackpressureProperties;
import baileyes.eyes.backpressure.dto.SubmitResult;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class BoundedQueueService {

    private final ThreadPoolExecutor executor;
    private final BackpressureProperties properties;

    public SubmitResult submit(String jobId) {
        try {
            executor.execute(() -> process(jobId));
            return SubmitResult.accepted(jobId, executor.getQueue().size());
        } catch (RejectedExecutionException e) {
            log.warn("Job {} rejected: queue full ({}), active={}",
                jobId, executor.getQueue().size(), executor.getActiveCount());
            return SubmitResult.rejected(jobId, executor.getQueue().size());
        }
    }

    public int queueSize() {
        return executor.getQueue().size();
    }

    public int activeCount() {
        return executor.getActiveCount();
    }

    private void process(String jobId) {
        try {
            Thread.sleep(properties.getProcessingDelayMs());
            log.info("Job {} processed", jobId);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("Job {} interrupted", jobId);
        }
    }
}
` },
            { file: 'ExecutorConfig.java', pkg: 'baileyes.eyes.backpressure.config', src:
                    `package baileyes.eyes.backpressure.config;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(BackpressureProperties.class)
@RequiredArgsConstructor
public class ExecutorConfig {

    private final BackpressureProperties properties;

    /**
     * Bounded queue — главный элемент backpressure.
     * При переполнении AbortPolicy выбрасывает RejectedExecutionException,
     * и HTTP-слой отвечает 429/503 вместо бесконечного роста памяти.
     */
    @Bean(destroyMethod = "shutdown")
    public ThreadPoolExecutor orderExecutor() {
        return new ThreadPoolExecutor(
            properties.getCorePoolSize(),
            properties.getMaxPoolSize(),
            60L,
            TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(properties.getQueueCapacity()),
            new ThreadPoolExecutor.AbortPolicy()
        );
    }
}
` },
            { file: 'BackpressureController.java', pkg: 'baileyes.eyes.backpressure.controller', src:
                    `package baileyes.eyes.backpressure.controller;

import baileyes.eyes.backpressure.dto.JobRequest;
import baileyes.eyes.backpressure.dto.SubmitResult;
import baileyes.eyes.backpressure.service.BoundedQueueService;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/jobs")
@RequiredArgsConstructor
public class BackpressureController {

    private final BoundedQueueService queueService;

    @PostMapping
    public ResponseEntity<SubmitResult> submit(@RequestBody JobRequest request) {
        SubmitResult result = queueService.submit(request.getId());

        if (!result.isAccepted()) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, "1")
                .body(result);
        }
        return ResponseEntity.accepted().body(result);
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("queueSize", queueService.queueSize());
        stats.put("active", queueService.activeCount());
        return stats;
    }
}
` }
        ]
    });

})(window.App);

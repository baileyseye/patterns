/* ==========================================================================
   Паттерн: retry-jitter
   Загружается по требованию из app.js (роутинг #/retry-jitter)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 17. RETRY + JITTER ===== */
    App.registerPattern('retry-jitter', {
        title: 'Retry + Jitter', subtitle: 'Exponential backoff + full jitter против retry storm', category: 'reliability',
        javaClasses: ['Retryable', 'RetryPolicy', 'ExponentialBackoff', 'RetryExecutor', 'RetryableAspect', 'RetryExhaustedException'],
        essence: '<p><strong>Retry + Jitter</strong> — это не просто «повторить три раза». Без задержки и jitter все клиенты повторяют запрос одновременно и добивают уже перегруженный сервис. ' +
            'Экспоненциальная задержка <code>base × 2^attempt</code> даёт сервису время восстановиться, а <em>full jitter</em> — случайный разброс <code>[0, delay]</code> — разносит повторы по времени. ' +
            'Повторять можно только идемпотентные операции, иначе появятся дубликаты.</p>',
        diagram: function (host) {
            var u = new Uml(880, 250);
            u.box(20, 20, 240, 'RetryableAspect', '@Aspect @Around', ['+ retry(pjp, retryable)', 'maxAttempts, jitter'], 'spring');
            u.box(330, 20, 220, 'RetryExecutor', '@Component', ['+ execute(Supplier, policy)', 'loop attempts'], 'spring');
            u.box(620, 20, 230, 'ExponentialBackoff', '@Component', ['+ delayMillis(attempt)', 'full jitter'], 'spring');
            u.box(20, 150, 240, 'RetryPolicy', '@Builder', ['maxAttempts, baseDelayMs', 'maxDelayMs, jitter'], 'entity');
            u.box(330, 150, 220, 'TargetService', 'downstream', ['+ call()'], 'spring');
            u.box(620, 150, 230, 'RetryExhaustedException', 'RuntimeException', ['attempts, cause'], 'entity');
            u.arrow(260, 55, 330, 55, 'dep', 'execute');
            u.arrow(550, 55, 620, 55, 'dep', 'delay');
            u.arrow(260, 190, 330, 55, 'dep', 'policy');
            u.arrow(440, 88, 440, 150, 'dep', 'invoke');
            u.arrow(550, 190, 620, 190, 'dep', 'after max attempts');
            put(host, u, 'Jitter не уменьшает число попыток — он разносит их во времени, чтобы клиенты не били синхронно.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-run>simulate 5 clients</button>' +
                '<label class="switch"><input type="checkbox" id="rjJitter" checked><span class="track"></span>full jitter</label>' +
                '<div class="field"><span class="lbl">clients</span><select id="rjClients"><option>3</option><option selected>5</option><option>8</option></select></div>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="panel"><h4>Retry timeline · 4 attempts · base 200 ms</h4>' +
                '<div class="gantt" id="rjChart"></div><div class="order-note" id="rjNote"><span class="tag">jitter</span> выключите jitter и запустите снова</div></div>' +
                '<div id="rjTerm" style="margin-top:14px"></div>';
            var term = ctx.terminal('RetryExecutor · exponential backoff');
            host.querySelector('#rjTerm').appendChild(term.node);
            var chart = host.querySelector('#rjChart'), note = host.querySelector('#rjNote');
            var base = 200, maxDelay = 2000, attempts = 4, totalMs = 3600;
            function delayFor(attempt, jitter) {
                var exp = Math.min(maxDelay, base * Math.pow(2, attempt - 1));
                return jitter ? Math.floor(Math.random() * (exp + 1)) : exp;
            }
            function run() {
                var clients = Number(host.querySelector('#rjClients').value);
                var jitter = host.querySelector('#rjJitter').checked;
                var rows = [], allTimes = [], maxConcurrent = 0;
                for (var c = 1; c <= clients; c++) {
                    var times = [0], t = 0;
                    for (var attempt = 1; attempt < attempts; attempt++) {
                        t += delayFor(attempt, jitter);
                        times.push(t);
                    }
                    allTimes.push(times);
                    rows.push('<div class="gantt-row"><div class="hint" style="font-family:var(--mono);font-size:10.5px">client-' + c + '</div><div class="gantt-track">' +
                        times.map(function (ms, i) {
                            var left = Math.min(98, ms / totalMs * 100);
                            return '<i class="gantt-bar ' + (i % 2 ? 'gb-b' : 'gb-a') + '" title="attempt ' + (i + 1) + ' @ ' + ms + ' ms" style="left:' + left.toFixed(2) + '%;width:1.3%;padding:0"></i>';
                        }).join('') + '</div></div>');
                }
                for (var bucket = 0; bucket < totalMs; bucket += 50) {
                    var count = 0;
                    allTimes.forEach(function (times) {
                        times.forEach(function (ms) { if (ms >= bucket && ms < bucket + 50) count++; });
                    });
                    if (count > maxConcurrent) maxConcurrent = count;
                }
                chart.innerHTML = rows.join('');
                note.innerHTML = '<span class="tag">' + (jitter ? 'full jitter: ON' : 'full jitter: OFF') + '</span> ' +
                    'клиентов: ' + clients + ' · одновременных retry в пике: <b>' + maxConcurrent + '</b>' +
                    (jitter ? ' · нагрузка размазана' : ' · retry storm');
                term.info('RetryPolicy(maxAttempts=' + attempts + ', baseDelay=' + base + 'ms, jitter=' + jitter + ')', 'RetryExecutor');
                term.info('clients=' + clients + ' · max simultaneous retries=' + maxConcurrent, 'RetryExecutor');
                if (!jitter) term.warn('без jitter клиенты повторяют синхронно — retry storm', 'RetryExecutor');
                else term.ok('jitter разносит повторы во времени', 'RetryExecutor');
            }
            function clear() {
                chart.innerHTML = '';
                note.innerHTML = '<span class="tag">jitter</span> выключите jitter и запустите снова';
                term.clear();
            }
            host.querySelector('[data-run]').addEventListener('click', run);
            host.querySelector('[data-clear]').addEventListener('click', clear);
        },
        code: [
            { file: 'ExponentialBackoff.java', pkg: 'baileyes.eyes.retryjitter.retry', src:
                    `package baileyes.eyes.retryjitter.retry;

import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Component;

@Component
public class ExponentialBackoff {

    /**
     * Exponential backoff с full jitter:
     * без jitter все клиенты повторяют запрос одновременно, создавая retry storm.
     */
    public long delayMillis(int attempt, RetryPolicy policy) {
        long exponential = policy.getBaseDelayMs()
            * (1L << Math.min(attempt - 1, 20));
        long capped = Math.min(exponential, policy.getMaxDelayMs());

        if (!policy.isJitter()) {
            return capped;
        }
        return ThreadLocalRandom.current().nextLong(0, capped + 1);
    }
}
` },
            { file: 'RetryExecutor.java', pkg: 'baileyes.eyes.retryjitter.retry', src:
                    `package baileyes.eyes.retryjitter.retry;

import baileyes.eyes.retryjitter.exception.RetryExhaustedException;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class RetryExecutor {

    private final ExponentialBackoff backoff;

    public <T> T execute(Supplier<T> action, RetryPolicy policy) {
        RuntimeException lastError = null;

        for (int attempt = 1; attempt <= policy.getMaxAttempts(); attempt++) {
            try {
                return action.get();
            } catch (RuntimeException e) {
                lastError = e;
                if (attempt == policy.getMaxAttempts()) {
                    break;
                }

                long delay = backoff.delayMillis(attempt, policy);
                log.warn("Attempt {}/{} failed: {}. Retry in {} ms (jitter={})",
                    attempt, policy.getMaxAttempts(), e.getMessage(), delay, policy.isJitter());
                sleep(delay);
            }
        }

        throw new RetryExhaustedException(policy.getMaxAttempts(), lastError);
    }

    private void sleep(long delayMs) {
        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Retry interrupted", e);
        }
    }
}
` },
            { file: 'RetryableAspect.java', pkg: 'baileyes.eyes.retryjitter.aspect', src:
                    `package baileyes.eyes.retryjitter.aspect;

import baileyes.eyes.retryjitter.annotation.Retryable;
import baileyes.eyes.retryjitter.exception.RetryInvocationException;
import baileyes.eyes.retryjitter.retry.RetryExecutor;
import baileyes.eyes.retryjitter.retry.RetryPolicy;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component
@RequiredArgsConstructor
public class RetryableAspect {

    private final RetryExecutor retryExecutor;

    @Around("@annotation(retryable)")
    public Object retry(ProceedingJoinPoint pjp, Retryable retryable) throws Throwable {
        RetryPolicy policy = RetryPolicy.builder()
            .maxAttempts(retryable.maxAttempts())
            .baseDelayMs(retryable.baseDelayMs())
            .maxDelayMs(retryable.maxDelayMs())
            .jitter(retryable.jitter())
            .build();

        try {
            return retryExecutor.execute(() -> {
                try {
                    return pjp.proceed();
                } catch (Throwable e) {
                    throw new RetryInvocationException(e);
                }
            }, policy);
        } catch (RetryInvocationException e) {
            throw e.getCause();
        }
    }
}
` }
        ]
    });

})(window.App);

/* ==========================================================================
   Паттерн: rate-limiter
   Загружается по требованию из app.js (роутинг #/rate-limiter)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 16. RATE LIMITER ===== */
    App.registerPattern('rate-limiter', {
        title: 'Rate Limiter', subtitle: 'Token bucket: burst + refill → 429 и Retry-After · local / Redis', category: 'reliability',
        javaClasses: ['RateLimit', 'TokenBucket', 'InMemoryRateLimiter', 'RedisRateLimiter', 'RateLimitAspect', 'RateLimitExceededException'],
        essence: '<p><strong>Rate Limiter</strong> ограничивает скорость запросов на ключ: пользователя, IP или tenant. ' +
            'Token bucket разрешает короткий burst в пределах <code>capacity</code>, а затем пополняет токены со скоростью <code>refillTokens / refillPeriod</code>. ' +
            'Пустой bucket → <code>429 Too Many Requests</code> и <code>Retry-After</code>. В одном инстансе достаточно <code>ConcurrentHashMap</code>, в кластере — атомарный token bucket в Redis (Lua).</p>',
        diagram: function (host) {
            var u = new Uml(880, 250);
            u.box(20, 20, 240, 'RateLimiterController', '@RestController', ['+ GET /api/limited/ping', '@RateLimit(capacity = 5)'], 'spring');
            u.box(330, 20, 220, 'RateLimitAspect', '@Aspect @Around', ['+ enforce(pjp, limit)', 'key = user / IP / tenant'], 'spring');
            u.box(620, 20, 230, 'RateLimit', 'annotation', ['capacity, refillTokens', 'refillPeriodSeconds'], 'abs');
            u.box(20, 150, 240, 'InMemoryRateLimiter', '@Component', ['ConcurrentHashMap<String, TokenBucket>', '+ tryAcquire(key)'], 'spring');
            u.box(330, 150, 220, 'RateLimiter', '«interface»', ['+ tryAcquire(key, limit)'], 'iface');
            u.box(620, 150, 230, 'RedisRateLimiter', '@Component', ['+ Lua token bucket', 'atomic across pods'], 'spring');
            u.arrow(260, 55, 330, 55, 'dep', '@RateLimit');
            u.arrow(550, 55, 620, 55, 'dep', '');
            u.arrow(440, 88, 440, 150, 'dep', 'delegate');
            u.arrow(330, 190, 260, 190, 'impl', '');
            u.arrow(550, 190, 620, 190, 'impl', '');
            put(host, u, 'Лимитер выбирается по ключу и режиму: in-memory для одного pod, Redis — для всего кластера.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-one>1 request</button>' +
                '<button class="btn" data-burst>burst 10</button>' +
                '<button class="btn" data-reset>refill / reset</button>' +
                '<label class="switch"><input type="checkbox" id="rlRedis"><span class="track"></span>Redis (distributed)</label>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="rl-stage">' +
                '<div class="panel rl-bucket">' +
                '<h4>Token bucket · capacity 5 · refill 1/s</h4>' +
                '<div class="rl-tokens" id="rlTokens"></div>' +
                '<div class="rl-status" id="rlStatus">idle</div>' +
                '<p class="hint">1 токен = 1 запрос. Пустой bucket → <b>429</b> + <code>Retry-After: 1</code>.</p>' +
                '</div>' +
                '<div class="panel"><h4>HTTP / limiter</h4><div class="metrics" id="rlStats"></div>' +
                '<div class="data-out" id="rlOut" style="margin-top:10px">—</div><div id="rlTerm" style="margin-top:12px"></div></div>' +
                '</div>';
            var term = ctx.terminal('RateLimiter · token bucket');
            host.querySelector('#rlTerm').appendChild(term.node);
            var capacity = 5, tokens = capacity, allowed = 0, denied = 0, epoch = 0;
            var tokensEl = host.querySelector('#rlTokens'), statusEl = host.querySelector('#rlStatus');
            var statsEl = host.querySelector('#rlStats'), outEl = host.querySelector('#rlOut');
            function redisMode() { return host.querySelector('#rlRedis').checked; }
            function metric(k, v, c) { return '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>'; }
            function render() {
                var html = '';
                for (var i = 0; i < capacity; i++) html += '<span class="rl-token' + (i >= tokens ? ' spent' : '') + '"></span>';
                tokensEl.innerHTML = html;
                statsEl.innerHTML =
                    metric('allowed', allowed, 'good') +
                    metric('denied', denied, denied ? 'bad' : '') +
                    metric('tokens', tokens, tokens ? 'good' : 'warnc') +
                    metric('limiter', redisMode() ? 'Redis' : 'memory', '');
            }
            function callOne() {
                var limiter = redisMode() ? 'RedisRateLimiter' : 'InMemoryRateLimiter';
                if (tokens > 0) {
                    tokens--; allowed++;
                    statusEl.textContent = '200 OK · token consumed';
                    statusEl.className = 'rl-status ok';
                    outEl.innerHTML = '<span class="status-badge s-2xx">200</span> OK · X-RateLimit-Remaining: ' + tokens;
                    term.ok('tryAcquire → true · tokens=' + tokens, limiter);
                } else {
                    denied++;
                    statusEl.textContent = '429 Too Many Requests · Retry-After: 1';
                    statusEl.className = 'rl-status err';
                    outEl.innerHTML = '<span class="status-badge s-4xx">429</span> Too Many Requests · Retry-After: 1';
                    term.error('tryAcquire → false · bucket empty', limiter);
                }
                render();
            }
            function burst() {
                var myEpoch = epoch, i = 0;
                var iv = ctx.every(90, function () {
                    if (myEpoch !== epoch) { ctx.cancel(iv); return; }
                    callOne();
                    if (++i >= 10) ctx.cancel(iv);
                });
            }
            function reset() {
                epoch++;
                tokens = capacity; allowed = 0; denied = 0;
                statusEl.textContent = 'idle'; statusEl.className = 'rl-status';
                outEl.textContent = '—';
                term.clear(); render();
                term.info('bucket reset: tokens=' + tokens, 'RateLimiter');
            }
            host.querySelector('[data-one]').addEventListener('click', callOne);
            host.querySelector('[data-burst]').addEventListener('click', burst);
            host.querySelector('[data-reset]').addEventListener('click', reset);
            host.querySelector('[data-clear]').addEventListener('click', reset);
            host.querySelector('#rlRedis').addEventListener('change', function () {
                term.info('limiter switched to ' + (redisMode() ? 'Redis Lua' : 'in-memory token bucket'), 'RateLimiter');
                render();
            });
            ctx.every(1000, function () {
                if (tokens < capacity) {
                    tokens++;
                    term.debug('refill +1 token', redisMode() ? 'RedisRateLimiter' : 'InMemoryRateLimiter');
                    render();
                }
            });
            render();
        },
        code: [
            { file: 'TokenBucket.java', pkg: 'baileyes.eyes.ratelimiter.service', src:
                    `package baileyes.eyes.ratelimiter.service;

/**
 * Потокобезопасный token bucket.
 * Ёмкость ограничивает burst, refillTokens за refillPeriod — устойчивую скорость.
 */
public class TokenBucket {

    private final int capacity;
    private final int refillTokens;
    private final long refillPeriodNanos;

    private double tokens;
    private long lastRefillNanos;

    public TokenBucket(int capacity, int refillTokens, int refillPeriodSeconds) {
        this.capacity = capacity;
        this.refillTokens = refillTokens;
        this.refillPeriodNanos = refillPeriodSeconds * 1_000_000_000L;
        this.tokens = capacity;
        this.lastRefillNanos = System.nanoTime();
    }

    public synchronized boolean tryConsume() {
        refill();
        if (tokens < 1.0d) {
            return false;
        }
        tokens -= 1.0d;
        return true;
    }

    public synchronized int availableTokens() {
        refill();
        return (int) Math.floor(tokens);
    }

    private void refill() {
        long now = System.nanoTime();
        long elapsed = now - lastRefillNanos;
        if (elapsed < refillPeriodNanos) {
            return;
        }

        double periods = (double) elapsed / refillPeriodNanos;
        double replenished = periods * refillTokens;
        if (replenished >= 1.0d) {
            tokens = Math.min(capacity, tokens + replenished);
            lastRefillNanos = now;
        }
    }
}
` },
            { file: 'RateLimitAspect.java', pkg: 'baileyes.eyes.ratelimiter.aspect', src:
                    `package baileyes.eyes.ratelimiter.aspect;

import baileyes.eyes.ratelimiter.annotation.RateLimit;
import baileyes.eyes.ratelimiter.exception.RateLimitExceededException;
import baileyes.eyes.ratelimiter.service.InMemoryRateLimiter;
import baileyes.eyes.ratelimiter.service.RedisRateLimiter;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component
@RequiredArgsConstructor
public class RateLimitAspect {

    private final InMemoryRateLimiter inMemoryRateLimiter;
    private final RedisRateLimiter redisRateLimiter;

    @Around("@annotation(limit)")
    public Object enforce(ProceedingJoinPoint pjp, RateLimit limit) throws Throwable {
        String key = limit.key().isEmpty()
            ? pjp.getSignature().toShortString()
            : limit.key();

        boolean allowed = limit.distributed()
            ? redisRateLimiter.tryAcquire(key, limit)
            : inMemoryRateLimiter.tryAcquire(key, limit);

        if (!allowed) {
            throw new RateLimitExceededException(key);
        }

        return pjp.proceed();
    }
}
` },
            { file: 'RedisRateLimiter.java', pkg: 'baileyes.eyes.ratelimiter.service', src:
                    `package baileyes.eyes.ratelimiter.service;

import baileyes.eyes.ratelimiter.annotation.RateLimit;
import java.util.Collections;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RedisRateLimiter implements RateLimiter {

    private static final DefaultRedisScript<Long> TOKEN_BUCKET_SCRIPT = new DefaultRedisScript<>(
        String.join("\\n",
            "local key = KEYS[1]",
            "local capacity = tonumber(ARGV[1])",
            "local refill = tonumber(ARGV[2])",
            "local period = tonumber(ARGV[3])",
            "local now = tonumber(ARGV[4])",
            "local data = redis.call('HMGET', key, 'tokens', 'ts')",
            "local tokens = tonumber(data[1]) or capacity",
            "local ts = tonumber(data[2]) or now",
            "local delta = math.max(0, now - ts)",
            "tokens = math.min(capacity, tokens + delta / period * refill)",
            "local allowed = 0",
            "if tokens >= 1 then",
            "  tokens = tokens - 1",
            "  allowed = 1",
            "end",
            "redis.call('HMSET', key, 'tokens', tokens, 'ts', now)",
            "redis.call('PEXPIRE', key, period * 2)",
            "return allowed"
        ),
        Long.class
    );

    private final StringRedisTemplate redisTemplate;

    @Override
    public boolean tryAcquire(String key, RateLimit limit) {
        Long allowed = redisTemplate.execute(
            TOKEN_BUCKET_SCRIPT,
            Collections.singletonList("rate-limit:" + key),
            String.valueOf(limit.capacity()),
            String.valueOf(limit.refillTokens()),
            String.valueOf(limit.refillPeriodSeconds() * 1000L),
            String.valueOf(System.currentTimeMillis())
        );
        return allowed != null && allowed == 1L;
    }
}
` }
        ]
    });

})(window.App);

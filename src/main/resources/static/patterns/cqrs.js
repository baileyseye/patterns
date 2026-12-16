/* ==========================================================================
   Паттерн: CQRS + Read/Write Splitting
   Загружается по требованию из app.js (роутинг #/cqrs)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 21. CQRS + READ/WRITE SPLITTING ===== */
    App.registerPattern('cqrs', {
        title: 'CQRS + Read/Write Splitting', subtitle: 'PostgreSQL StatefulSet: primary ← writes, headless Service + replicas ← reads', category: 'architecture',
        javaClasses: ['ReadWriteRoutingDataSource', 'DataSourceConfig', 'OrderCommandService', 'OrderQueryService', 'Order', 'OrderRepository', 'OrderController'],
        essence: '<p><strong>CQRS</strong> разделяет команды и запросы. В полном CQRS у чтения и записи разные модели/проекции; здесь показан <em>CQRS-lite</em> — физическое read/write splitting. ' +
            'Обычная <code>@Transactional</code>-транзакция идёт на primary, а <code>@Transactional(readOnly = true)</code> — на реплики через <code>ReadWriteRoutingDataSource</code> и <code>LazyConnectionDataSourceProxy</code>. ' +
            'Headless Service даёт стабильные DNS-имена pod-ов, но не балансирует реплики: для чтения нужен отдельный read-service/оператор. Помните про replication lag, read-your-writes и failover primary.</p>',
        diagram: function (host) {
            var u = new Uml(880, 340);
            u.box(20, 20, 240, 'OrderController', '@RestController', ['+ POST /orders', '+ GET /orders'], 'spring');
            u.box(320, 20, 240, 'OrderCommandService', '@Transactional', ['+ create(request)'], 'spring');
            u.box(320, 140, 240, 'OrderQueryService', '@Transactional(readOnly=true)', ['+ findAll()', '+ findById()'], 'spring');
            u.box(620, 20, 240, 'ReadWriteRoutingDataSource', 'AbstractRoutingDataSource', ['readOnly ? replica : primary', 'LazyConnectionDataSourceProxy'], 'spring');
            u.box(20, 250, 220, 'postgres-0', 'PRIMARY', ['read + write'], 'entity');
            u.box(300, 250, 220, 'postgres-1', 'REPLICA', ['read only'], 'entity');
            u.box(580, 250, 280, 'postgres-2', 'REPLICA', ['postgres-0.postgres-headless', 'headless: stable pod DNS'], 'entity');
            u.arrow(260, 55, 320, 55, 'dep', 'command');
            u.arrow(260, 110, 320, 170, 'dep', 'query');
            u.arrow(560, 55, 620, 55, 'dep', 'route');
            u.arrow(560, 180, 620, 100, 'dep', 'route');
            u.arrow(620, 88, 130, 250, 'dep', 'write');
            u.arrow(660, 88, 410, 250, 'dep', 'read');
            u.arrow(720, 88, 720, 250, 'dep', 'read');
            put(host, u, 'Это CQRS-lite: разделён трафик, но модель данных одна. Full CQRS разделяет ещё и read/write models.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn primary" data-write>POST /orders · write</button>' +
                '<button class="btn" data-read>GET /orders · replica</button>' +
                '<button class="btn" data-read-primary>GET · read-your-writes</button>' +
                '<label class="switch"><input type="checkbox" id="cqLag" checked><span class="track"></span>replication lag 2s</label>' +
                '<label class="switch"><input type="checkbox" id="cqDown"><span class="track"></span>primary down</label>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="cqrs-stage">' +
                '<div class="panel"><h4>PostgreSQL StatefulSet · headless service</h4>' +
                '<div class="pg-grid" id="cqPods">' +
                '<div class="pg-pod primary" data-pod="0"><div class="nm">postgres-0</div><div class="role">primary</div><div class="hint">read + write</div></div>' +
                '<div class="pg-pod replica" data-pod="1"><div class="nm">postgres-1</div><div class="role">replica</div><div class="hint">read only</div></div>' +
                '<div class="pg-pod replica" data-pod="2"><div class="nm">postgres-2</div><div class="role">replica</div><div class="hint">read only</div></div>' +
                '</div>' +
                '<div class="pg-lag"><div class="hint">replication lag</div><div class="bar"><i id="cqLagBar"></i></div></div>' +
                '<div class="hint" style="margin-top:8px">postgres-0.postgres-headless · postgres-1... · postgres-2...</div>' +
                '</div>' +
                '<div class="panel"><h4>ReadWriteRoutingDataSource</h4>' +
                '<div class="cqrs-route"><span class="route write">@Transactional → primary</span><span class="route read">@Transactional(readOnly) → replica</span></div>' +
                '<div class="metrics" id="cqStats"></div>' +
                '<div class="json-view" id="cqOut" style="margin-top:10px;max-height:160px">—</div>' +
                '<div id="cqTerm" style="margin-top:12px"></div></div>' +
                '</div>';
            var term = ctx.terminal('OrderController · ReadWriteRoutingDataSource');
            host.querySelector('#cqTerm').appendChild(term.node);
            var pods = Array.prototype.slice.call(host.querySelectorAll('.pg-pod'));
            var statsEl = host.querySelector('#cqStats'), outEl = host.querySelector('#cqOut'), lagBar = host.querySelector('#cqLagBar');
            var primary = [], replicas = [[], []], writes = 0, replicaReads = 0, consistentReads = 0, stale = 0;
            var roundRobin = 0, epoch = 0;
            function metric(k, v, c) { return '<div class="metric"><div class="k">' + k + '</div><div class="v ' + c + '">' + v + '</div></div>'; }
            function lagOn() { return host.querySelector('#cqLag').checked; }
            function primaryDown() { return host.querySelector('#cqDown').checked; }
            function short(id) { return String(id).slice(0, 8); }
            function flash(index) {
                var p = pods[index]; if (!p) return;
                p.classList.add('lit');
                ctx.later(550, function () { p.classList.remove('lit'); });
            }
            function renderStats() {
                statsEl.innerHTML =
                    metric('writes', writes, writes ? 'good' : '') +
                    metric('replica reads', replicaReads, '') +
                    metric('consistent', consistentReads, '') +
                    metric('stale', stale, stale ? 'bad' : '');
            }
            function show(data) {
                outEl.innerHTML = ctx.hlJson(JSON.stringify(data, null, 2));
            }
            function replicate(order, myEpoch) {
                if (myEpoch !== epoch) return;
                replicas[0].push(order);
                replicas[1].push(order);
                lagBar.style.width = '0%';
                flash(1); flash(2);
                term.info('WAL replay → postgres-1/postgres-2', 'PostgreSQL');
            }
            function write() {
                if (primaryDown()) {
                    term.error('SQLException: primary is down → 503', 'OrderCommandService');
                    show({ status: 503, error: 'primary unavailable' });
                    return;
                }
                var myEpoch = epoch;
                var order = { id: ctx.uuid(), amount: '99.00' };
                primary.push(order); writes++;
                flash(0);
                term.info('BEGIN → primary · INSERT order ' + short(order.id), 'OrderCommandService');
                term.ok('COMMIT on postgres-0', 'PostgreSQL');
                show({ server: 'postgres-0', operation: 'write', orderId: order.id });
                if (lagOn()) {
                    lagBar.style.width = '100%';
                    term.warn('replication lag: 2s — replicas ещё не видели запись', 'PostgreSQL');
                    ctx.later(2000, function () { replicate(order, myEpoch); });
                } else {
                    replicate(order, myEpoch);
                }
                renderStats();
            }
            function read() {
                var myEpoch = epoch;
                roundRobin = (roundRobin + 1) % 2;
                var idx = roundRobin;
                var rows = replicas[idx];
                replicaReads++;
                flash(idx + 1);
                term.info('@Transactional(readOnly=true) → postgres-' + (idx + 1), 'OrderQueryService');
                show({ server: 'postgres-' + (idx + 1), operation: 'read', rows: rows });
                if (rows.length < primary.length) {
                    stale++;
                    term.warn('stale read: replica has ' + rows.length + '/' + primary.length + ' rows', 'PostgreSQL');
                } else {
                    term.ok('read consistent: ' + rows.length + ' rows', 'PostgreSQL');
                }
                renderStats();
            }
            function readPrimary() {
                consistentReads++;
                flash(0);
                term.info('@Transactional → postgres-0 (read-your-writes)', 'OrderQueryService');
                show({ server: 'postgres-0', operation: 'consistent read', rows: primary });
                term.ok('fresh read from primary avoids replication lag', 'PostgreSQL');
                renderStats();
            }
            function clearAll() {
                epoch++;
                primary = []; replicas = [[], []]; writes = 0; replicaReads = 0; consistentReads = 0; stale = 0;
                lagBar.style.width = '0%'; outEl.textContent = '—';
                renderStats(); term.clear();
            }
            host.querySelector('[data-write]').addEventListener('click', write);
            host.querySelector('[data-read]').addEventListener('click', read);
            host.querySelector('[data-read-primary]').addEventListener('click', readPrimary);
            host.querySelector('[data-clear]').addEventListener('click', clearAll);
            renderStats();
        },
        code: [
            { file: 'ReadWriteRoutingDataSource.java', pkg: 'baileyes.eyes.cqrs.datasource', src:
                    `package baileyes.eyes.cqrs.datasource;

import org.springframework.jdbc.datasource.lookup.AbstractRoutingDataSource;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Выбирает узел по режиму транзакции:
 * readOnly=true -> реплика, обычная транзакция -> primary.
 *
 * В production replica — это отдельный read-service, который
 * балансирует запросы между pod-ами StatefulSet.
 */
public class ReadWriteRoutingDataSource extends AbstractRoutingDataSource {

    public static final String PRIMARY = "primary";
    public static final String REPLICA = "replica";

    @Override
    protected Object determineCurrentLookupKey() {
        return TransactionSynchronizationManager.isCurrentTransactionReadOnly()
            ? REPLICA
            : PRIMARY;
    }
}
` },
            { file: 'DataSourceConfig.java', pkg: 'baileyes.eyes.cqrs.config', src:
                    `package baileyes.eyes.cqrs.config;

import baileyes.eyes.cqrs.datasource.ReadWriteRoutingDataSource;
import com.zaxxer.hikari.HikariDataSource;
import java.util.HashMap;
import java.util.Map;
import javax.sql.DataSource;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.datasource.LazyConnectionDataSourceProxy;

@Configuration
@EnableConfigurationProperties(ReadWriteDataSourceProperties.class)
@RequiredArgsConstructor
public class DataSourceConfig {

    private final ReadWriteDataSourceProperties properties;

    @Bean(name = "primaryDataSource")
    public DataSource primaryDataSource() {
        return createDataSource(properties.getPrimary());
    }

    @Bean(name = "replicaDataSource")
    public DataSource replicaDataSource() {
        return createDataSource(properties.getReplica());
    }

    @Bean
    @Primary
    public DataSource dataSource(
        @Qualifier("primaryDataSource") DataSource primary,
        @Qualifier("replicaDataSource") DataSource replica
    ) {
        Map<Object, Object> targets = new HashMap<>();
        targets.put(ReadWriteRoutingDataSource.PRIMARY, primary);
        targets.put(ReadWriteRoutingDataSource.REPLICA, replica);

        ReadWriteRoutingDataSource routing = new ReadWriteRoutingDataSource();
        routing.setTargetDataSources(targets);
        routing.setDefaultTargetDataSource(primary);
        routing.afterPropertiesSet();

        // Соединение берётся после старта транзакции,
        // когда @Transactional(readOnly = true) уже известен.
        return new LazyConnectionDataSourceProxy(routing);
    }

    private DataSource createDataSource(ReadWriteDataSourceProperties.Node node) {
        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(node.getUrl());
        dataSource.setUsername(node.getUsername());
        dataSource.setPassword(node.getPassword());
        dataSource.setMaximumPoolSize(node.getMaximumPoolSize());
        return dataSource;
    }
}
` },
            { file: 'OrderCommandService.java', pkg: 'baileyes.eyes.cqrs.service', src:
                    `package baileyes.eyes.cqrs.service;

import baileyes.eyes.cqrs.dto.CreateOrderRequest;
import baileyes.eyes.cqrs.entity.Order;
import baileyes.eyes.cqrs.repository.OrderRepository;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderCommandService {

    private final OrderRepository orderRepository;

    /**
     * Обычная транзакция -> ReadWriteRoutingDataSource выбирает primary.
     */
    @Transactional
    public Order create(CreateOrderRequest request) {
        Order order = new Order();
        order.setId(UUID.randomUUID());
        order.setCustomerId(request.getCustomerId());
        order.setAmount(request.getAmount());
        order.setCreatedAt(Instant.now());
        return orderRepository.save(order);
    }
}
` },
            { file: 'OrderQueryService.java', pkg: 'baileyes.eyes.cqrs.service', src:
                    `package baileyes.eyes.cqrs.service;

import baileyes.eyes.cqrs.entity.Order;
import baileyes.eyes.cqrs.repository.OrderRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderQueryService {

    private final OrderRepository orderRepository;

    /**
     * readOnly=true -> ReadWriteRoutingDataSource выбирает replica.
     * Помните: реплика может отставать, поэтому сразу после записи
     * возможен stale read.
     */
    @Transactional(readOnly = true)
    public List<Order> findAll() {
        return orderRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Order findById(UUID id) {
        return orderRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Order not found: " + id));
    }
}
` }
        ]
    });

})(window.App);

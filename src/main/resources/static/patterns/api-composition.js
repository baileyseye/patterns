/* ==========================================================================
   Паттерн: API Composition (BFF)
   Загружается по требованию из app.js (роутинг #/api-composition)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 13. API-COMPOSITION ===== */
    App.registerPattern('api-composition', {
        title: 'API Composition (BFF)', subtitle: 'BFF: параллельные вызовы сервисов, склейка DTO и частичный ответ при сбое', category: 'architecture',
        javaClasses: ['CompositeController', 'AgreementFacade', 'ConcurrentAgreementsService', 'DmsAgreementsService', 'PropertyAgreementsService', 'TravelAgreementsService', 'DmsClient', 'PropertyClient', 'TravelClient', 'UserClient', 'CommonDto', 'DmsAgreementDto', 'PropertyAgreementDto', 'TravelAgreementDto', 'PropertyType'],
        essence: '<p>API Composition: <code>GET /api/v1/agg/getAgreementsByIndividualId</code> возвращает ' +
            '<code>CompletableFuture&lt;ResponseEntity&lt;Map&lt;String, List&lt;CommonDto&gt;&gt;&gt;&gt;</code>. ' +
            '<code>AgreementFacade</code> запускает параллельно DMS/Property/Travel/User, результат склеивается в карту по типам. ' +
            'При падении одного источника — partial result.</p>',
        diagram: function (host) {
            var u = new Uml(860, 320);
            u.box(15, 15, 250, 'CompositeController', '@RestController /api/v1/agg', ['+ getAgreementsByIndividualId(UUID)', '→ CompletableFuture<ResponseEntity<…>>'], 'spring');
            u.box(320, 15, 250, 'AgreementFacade', '@Service', ['+ getAgreementsByIndividualId(UUID)', '→ CompletableFuture<Map<String, List<CommonDto>>>'], 'spring');
            u.box(620, 15, 225, 'ConcurrentAgreementsService<T>', '«interface»', ['+ getAgreements(UUID) : CompletableFuture<List<T>>'], 'iface');
            u.box(300, 140, 165, 'DmsAgreementsService', '@Service', ['+ getAgreements(UUID)'], 'spring');
            u.box(480, 140, 175, 'PropertyAgreementsService', '@Service', ['+ getAgreements(UUID)'], 'spring');
            u.box(670, 140, 175, 'TravelAgreementsService', '@Service', ['+ getAgreements(UUID)'], 'spring');
            u.box(300, 230, 165, 'DmsClient', '@FeignClient', []);
            u.box(480, 230, 175, 'PropertyClient', '@FeignClient', []);
            u.box(670, 230, 175, 'TravelClient', '@FeignClient', []);
            u.arrow(265, 55, 320, 55, 'assoc', 'DI');
            u.arrow(385, 140, 420, 92, 'impl', '');
            u.arrow(560, 140, 500, 92, 'impl', '');
            u.arrow(740, 140, 560, 92, 'impl', '');
            put(host, u, 'CompletableFuture.allOf → склейка в Map<String, List<CommonDto>>.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<div class="field" style="flex:1 1 320px"><span class="lbl">individualId</span>' +
                '<div style="display:flex;gap:7px"><input id="acId" type="text" style="flex:1 1 auto">' +
                '<button class="btn sm" data-rand>случайный UUID</button></div></div>' +
                '<button class="btn primary" data-get>GET /api/v1/agg/getAgreementsByIndividualId</button>' +
                '<label class="switch"><input type="checkbox" id="acFail"><span class="track"></span>TravelClient падает</label>' +
                '<button class="btn ghost sm" data-clear>очистить</button>' +
                '</div>' +
                '<div class="panel"><h4>Feign-вызовы (параллельно)</h4><div class="svc-grid" id="acSvc"></div></div>' +
                '<div class="two-col" style="margin-top:14px">' +
                '<div class="panel" style="padding:0"><div style="padding:13px"><h4>Map&lt;String, List&lt;CommonDto&gt;&gt;</h4></div>' +
                '<div class="json-view" id="acJson" style="margin:9px 13px 13px">—</div>' +
                '<div id="acPartial" style="padding:0 13px 13px"></div></div>' +
                '<div id="acTerm"></div></div>';
            var term = ctx.terminal('AgreementFacade');
            host.querySelector('#acTerm').appendChild(term.node);
            var svcGrid = host.querySelector('#acSvc'), jsonEl = host.querySelector('#acJson'), partial = host.querySelector('#acPartial');
            var SERVICES = [
                { id: 'DmsClient', role: 'DmsAgreementsService', base: 620 },
                { id: 'PropertyClient', role: 'PropertyAgreementsService', base: 900 },
                { id: 'TravelClient', role: 'TravelAgreementsService', base: 760 },
                { id: 'UserClient', role: 'UserClient', base: 410 }
            ];
            function renderSvc() {
                svcGrid.innerHTML = SERVICES.map(function (s) {
                    return '<div class="svc" data-s="' + s.id + '"><div class="nm">' + s.id + '</div>' +
                        '<div class="rl">' + esc(s.role) + '</div><div class="bar"><i></i></div>' +
                        '<div class="stt" data-stt>idle</div></div>';
                }).join('');
            }
            function rnd(min, max) { return min + Math.random() * (max - min); }
            host.querySelector('[data-rand]').addEventListener('click', function () { host.querySelector('#acId').value = ctx.uuid(); });
            if (!host.querySelector('#acId').value) host.querySelector('#acId').value = ctx.uuid();
            host.querySelector('[data-get]').addEventListener('click', function () {
                var individualId = host.querySelector('#acId').value.trim() || ctx.uuid();
                var travelFails = host.querySelector('#acFail').checked;
                renderSvc(); partial.innerHTML = ''; jsonEl.textContent = '…'; term.clear();
                term.info('GET /api/v1/agg/getAgreementsByIndividualId?individualId=' + individualId, 'CompositeController');
                var t0 = performance.now(), results = {}, pending = SERVICES.length;
                SERVICES.forEach(function (s) {
                    var el = svcGrid.querySelector('[data-s="' + s.id + '"]');
                    var bar = el.querySelector('.bar > i'), stt = el.querySelector('[data-stt]');
                    var dur = Math.round(s.base + rnd(-140, 260));
                    var failing = (s.id === 'TravelClient' && travelFails);
                    el.classList.add('busy');
                    stt.innerHTML = '<span class="spinner"></span>Feign… ~' + dur + 'ms';
                    var iv = ctx.every(45, function () {
                        bar.style.width = Math.min(100, (performance.now() - t0) / dur * 100) + '%';
                    });
                    ctx.later(dur, function () {
                        ctx.cancel(iv); bar.style.width = '100%';
                        el.classList.remove('busy');
                        if (failing) { el.classList.add('fail'); stt.textContent = '✖ 503'; term.error('FeignException: 503 → degrading', s.id); results[s.id] = null; }
                        else { el.classList.add('done'); stt.textContent = '✔ ' + Math.round(performance.now() - t0) + 'ms'; term.ok(s.id + ' in ' + Math.round(performance.now() - t0) + 'ms', s.id); results[s.id] = buildData(s.id, individualId); }
                        if (--pending === 0) compose(t0, results, individualId);
                    });
                });
            });
            function buildData(id, individualId) {
                var sid = individualId.slice(0, 8);
                if (id === 'DmsClient') return { section: 'ДМС', items: [{ agreementId: 'DMS-' + sid + '-01', individualId: individualId, type: 'DMS', programName: 'ДМС Стандарт' }] };
                if (id === 'PropertyClient') return { section: 'Имущество', items: [{ agreementId: 'PROP-' + sid, individualId: individualId, propertyType: 'APARTMENT' }] };
                if (id === 'TravelClient') return { section: 'Travel', items: [{ agreementId: 'TRV-' + sid, individualId: individualId, destination: 'Турция' }] };
                return { section: 'User', items: [{ individualId: individualId, lastName: 'Иванов' }] };
            }
            function compose(t0, results, individualId) {
                var total = Math.round(performance.now() - t0);
                term.info('CompletableFuture.allOf().join() → ' + total + ' ms', 'AgreementFacade');
                var map = {};
                var degraded = [];
                if (results.DmsClient) map['ДМС'] = results.DmsClient.items;
                if (results.PropertyClient) map['Имущество'] = results.PropertyClient.items;
                if (results.TravelClient) map['Travel'] = results.TravelClient.items;
                else degraded.push('Travel');
                var response = { individualId: individualId, agreements: map };
                jsonEl.innerHTML = App.hlJson(JSON.stringify(response, null, 2));
                if (degraded.length) {
                    partial.innerHTML = '<div class="partial">⚠ ' + degraded.join(', ') + ' недоступен — partial result (HTTP 200).</div>';
                } else partial.innerHTML = '<div class="note ok" style="margin:0 13px 13px">Все источники ответили.</div>';
                term.ok('ResponseEntity.ok → HTTP 200 · total=' + total + 'ms', 'CompositeController');
            }
            host.querySelector('[data-clear]').addEventListener('click', function () { term.clear(); jsonEl.textContent = '—'; partial.innerHTML = ''; renderSvc(); });
            renderSvc();
        },
        code: [
            { file: 'AgreementFacade.java', pkg: 'baileyes.eyes.apicomposition.service.aggregate', src:
                    `package baileyes.eyes.apicomposition.service.aggregate;

import baileyes.eyes.apicomposition.dto.ClientDto;
import baileyes.eyes.apicomposition.dto.CommonDto;
import baileyes.eyes.apicomposition.service.aggregate.facade.agreements.ConcurrentAgreementsService;
import baileyes.eyes.apicomposition.service.aggregate.facade.agreements.DmsAgreementsService;
import baileyes.eyes.apicomposition.service.aggregate.facade.agreements.PropertyAgreementsService;
import baileyes.eyes.apicomposition.service.aggregate.facade.agreements.TravelAgreementsService;
import baileyes.eyes.apicomposition.service.aggregate.facade.clients.ConcurrentClientService;
import baileyes.eyes.apicomposition.service.aggregate.facade.clients.DmsServiceClient;
import baileyes.eyes.apicomposition.service.aggregate.facade.clients.TravelServiceClient;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jetbrains.annotations.Contract;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Unmodifiable;
import org.springframework.stereotype.Component;


@Component
@RequiredArgsConstructor
public class AgreementFacade {

    /**
     * DMS сервис
     */
    private final DmsAgreementsService dmsService;

    /**
     * Property сервис
     */
    private final PropertyAgreementsService propertyService;

    /**
     * Travel сервис
     */
    private final TravelAgreementsService travelService;

    /**
     * DMS клиент
     */
    private final DmsServiceClient dmsServiceClient;

    /**
     * Travel клиент
     */
    private final TravelServiceClient travelServiceClient;

    /**
     * Получение сгруппированных договоров
     *
     * @param individualId идентификатор физического лица
     * @return список сгруппированных договоров
     */
    public CompletableFuture<Map<String, List<CommonDto>>> getAggregatedAgreements(
            UUID individualId) {
        List<ConcurrentAgreementsService<?>> agreementServices = getConcurrentAgreementsServices();

        List<ConcurrentClientService> clientServices = getConcurrentClientServices();

        return getMapCompletableFuture(individualId,
                agreementServices,
                clientServices);
    }

    private static CompletableFuture<Map<String, List<CommonDto>>> getMapCompletableFuture(
            UUID individualId,
            List<ConcurrentAgreementsService<?>> agreementServices,
            List<ConcurrentClientService> clientServices) {

        CompletableFuture<List<CommonDto>> agreementsFuture =
                getListCompletableFuture(individualId, agreementServices);
        CompletableFuture<List<CommonDto>> clientsFuture =
                getCompletableFuture(individualId, clientServices);

        return CompletableFuture.allOf(agreementsFuture, clientsFuture)
                .thenApply(voidResult -> {
                            Map<String, List<CommonDto>> response = new LinkedHashMap<>();
                            response.put("agreements", agreementsFuture.join());
                            response.put("clients", clientsFuture.join());
                            return response;
                        });
    }

    private static CompletableFuture<List<CommonDto>> getCompletableFuture(UUID individualId,
            @NotNull List<ConcurrentClientService> clientServices) {

        List<CompletableFuture<Map<UUID, ClientDto>>> futures =
                new ArrayList<>();

        for (ConcurrentClientService service : clientServices) {
            futures.add(service.getClientsByAgreements(individualId)
                    .handle((result, error) -> error != null || result == null
                            ? Collections.<UUID, ClientDto>emptyMap()
                            : result));
        }

        return CompletableFuture.allOf(futures.toArray(new CompletableFuture[0]))
                .thenApply(voidResult -> futures.stream()
                        .flatMap(future -> future.join().values().stream())
                        .map(CommonDto.class::cast)
                        .collect(Collectors.toList()));
    }

    private static CompletableFuture<List<CommonDto>> getListCompletableFuture(UUID individualId,
            @NotNull List<ConcurrentAgreementsService<?>> agreementServices) {

        List<CompletableFuture<List<CommonDto>>> futures =
                new ArrayList<>();

        for (ConcurrentAgreementsService<?> service : agreementServices) {
            futures.add(service.getAgreements(individualId)
                    .<List<CommonDto>>handle((result, error) -> error != null || result == null
                            ? Collections.<CommonDto>emptyList()
                            : new ArrayList<CommonDto>(result)));
        }

        return CompletableFuture.allOf(futures.toArray(new CompletableFuture[0]))
                .thenApply(voidResult -> futures.stream()
                        .flatMap(future -> future.join().stream())
                        .collect(Collectors.toList()));
    }

    @Contract(value = " -> new", pure = true)
    private @NotNull @Unmodifiable List<ConcurrentClientService> getConcurrentClientServices() {
        return Collections.unmodifiableList(Arrays.<ConcurrentClientService>asList(
                dmsServiceClient,
                travelServiceClient
        ));
    }

    @Contract(value = " -> new", pure = true)
    private @Unmodifiable List<ConcurrentAgreementsService<?>> getConcurrentAgreementsServices() {
        return Collections.unmodifiableList(Arrays.<ConcurrentAgreementsService<?>>asList(
                dmsService,
                propertyService,
                travelService
        ));
    }
}
` },
            { file: 'CompositeController.java', pkg: 'baileyes.eyes.apicomposition.controller', src:
                    `package baileyes.eyes.apicomposition.controller;

import baileyes.eyes.apicomposition.dto.CommonDto;
import baileyes.eyes.apicomposition.service.AgreementService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import lombok.AllArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@AllArgsConstructor
@RequestMapping("api/v1/agg")
public class CompositeController {

    /**
     * Сервис для работы с договорами
     */
    private final AgreementService service;

    /**
     * Метод для получения договоров и клиентов по идентификатору физического лица
     *
     * @param individualId идентификатор физического лица
     * @return список договоров и клиентов
     */
    @GetMapping("/getAgreementsByIndividualId")
    public CompletableFuture<ResponseEntity<Map<String, List<CommonDto>>>> getAgreementsByIndividualId(
        @RequestParam UUID individualId) {
        return service.getAggregatedAgreements(individualId)
            .thenApply(ResponseEntity::ok);
    }
}
` }
        ]
    });

})(window.App);

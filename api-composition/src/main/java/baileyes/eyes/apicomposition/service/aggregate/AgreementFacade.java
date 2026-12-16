package baileyes.eyes.apicomposition.service.aggregate;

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

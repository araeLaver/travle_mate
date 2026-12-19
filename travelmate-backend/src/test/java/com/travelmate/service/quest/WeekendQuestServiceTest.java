package com.travelmate.service.quest;

import com.travelmate.dto.quest.WeekendQuestDto;
import com.travelmate.entity.nft.CollectibleLocation;
import com.travelmate.entity.nft.LocationCategory;
import com.travelmate.entity.nft.Rarity;
import com.travelmate.repository.nft.CollectibleLocationRepository;
import com.travelmate.repository.nft.UserNftCollectionRepository;
import com.travelmate.service.nft.GpsVerificationService;
import com.travelmate.service.nft.InMemoryLocationHistoryStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("WeekendQuestService 테스트")
class WeekendQuestServiceTest {

    @Mock
    private CollectibleLocationRepository collectibleLocationRepository;

    @Mock
    private UserNftCollectionRepository userNftCollectionRepository;

    private WeekendQuestService weekendQuestService;

    @BeforeEach
    void setUp() {
        GpsVerificationService gpsVerificationService = new GpsVerificationService(new InMemoryLocationHistoryStore());
        weekendQuestService = new WeekendQuestService(
                collectibleLocationRepository,
                userNftCollectionRepository,
                gpsVerificationService
        );
    }

    @Test
    @DisplayName("검증된 DB 장소만으로 주말 퀘스트 3개를 생성하고 미수집 배지를 우선 추천한다")
    void generatesThreeVerifiedQuestsPrioritizingUncollected() {
        List<CollectibleLocation> spots = List.of(
                spot(1L, "남한산성 수어장대", 37.4793, 127.1764, LocationCategory.CULTURAL_HERITAGE, Rarity.LEGENDARY, 1000),
                spot(2L, "남한산성 행궁", 37.4790, 127.1818, LocationCategory.CULTURAL_HERITAGE, Rarity.EPIC, 500),
                spot(3L, "남한산성 북문", 37.4848, 127.1830, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300),
                spot(4L, "경안천 습지생태공원", 37.4694, 127.3106, LocationCategory.NATURE, Rarity.EPIC, 500),
                spot(5L, "퇴촌 토마토거리", 37.4702, 127.3119, LocationCategory.HIDDEN_GEM, Rarity.COMMON, 150)
        );
        when(collectibleLocationRepository.findByIsActiveTrue()).thenReturn(spots);
        when(userNftCollectionRepository.findCollectedLocationIdsByUserId(10L)).thenReturn(List.of(1L));

        WeekendQuestDto.GenerateResponse response = weekendQuestService.generateWeekendQuests(
                10L,
                WeekendQuestDto.GenerateRequest.builder()
                        .region("경기광주·남한산성")
                        .companion("FAMILY")
                        .transport("CAR")
                        .availableHours(4)
                        .theme("HEALING")
                        .build()
        );

        assertThat(response.getSource()).isEqualTo("DB_VERIFIED_RULE");
        assertThat(response.getQuests()).hasSize(3);
        assertThat(response.getQuests().get(0).getStops()).hasSize(3);
        assertThat(response.getQuests().get(0).getStops().get(0).getLocationId()).isNotEqualTo(1L);
        assertThat(response.getQuests().get(0).getStops().get(0).getMissionPrompt()).contains("[가족 미션]");
    }

    @Test
    @DisplayName("도보 이동 제약(4km)을 초과한 스팟만 가까운 검증 후보로 국소 치환한다")
    void replacesOnlyViolatingStopLocallyForWalkConstraint() {
        List<CollectibleLocation> spots = List.of(
                spot(1L, "남한산성 행궁", 37.4790, 127.1818, LocationCategory.CULTURAL_HERITAGE, Rarity.LEGENDARY, 1000),
                spot(2L, "멀리 떨어진 문화유산", 37.3384, 127.2916, LocationCategory.CULTURAL_HERITAGE, Rarity.LEGENDARY, 1000), // ~18km 떨어짐 (초안 2순위 진입)
                spot(3L, "남한산성 남문", 37.4733, 127.1806, LocationCategory.LANDMARK, Rarity.COMMON, 150), // ~630m
                spot(4L, "남한산성 북문", 37.4848, 127.1830, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300) // ~650m
        );
        when(collectibleLocationRepository.findByIsActiveTrue()).thenReturn(spots);

        WeekendQuestDto.GenerateResponse response = weekendQuestService.generateWeekendQuests(
                null,
                WeekendQuestDto.GenerateRequest.builder()
                        .region("경기광주·남한산성")
                        .companion("SOLO")
                        .transport("WALK")
                        .availableHours(3)
                        .theme("CULTURE")
                        .build()
        );

        WeekendQuestDto.QuestOption firstQuest = response.getQuests().get(0);
        assertThat(firstQuest.isConstraintChecksPassed()).isTrue();
        assertThat(firstQuest.getReplacedStopCount()).isGreaterThanOrEqualTo(1);
        assertThat(firstQuest.getStops())
                .extracting(WeekendQuestDto.QuestStop::getLocationId)
                .doesNotContain(2L);
    }

    private CollectibleLocation spot(
            Long id, String name, double lat, double lng,
            LocationCategory category, Rarity rarity, int points) {
        return CollectibleLocation.builder()
                .id(id)
                .name(name)
                .description(name + " 설명")
                .latitude(lat)
                .longitude(lng)
                .collectRadius(120.0)
                .category(category)
                .rarity(rarity)
                .country("대한민국")
                .city("광주시")
                .region("경기광주·남한산성")
                .pointReward(points)
                .isActive(true)
                .isSeasonalEvent(false)
                .build();
    }
}

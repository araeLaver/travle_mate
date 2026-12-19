package com.travelmate.config;

import com.travelmate.entity.nft.CollectibleLocation;
import com.travelmate.entity.nft.LocationCategory;
import com.travelmate.entity.nft.Rarity;
import com.travelmate.repository.nft.CollectibleLocationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 경기광주·남한산성권 파일럿 플레이 스팟 20곳 멱등 시더.
 * 운영 환경에서 Flyway가 비활성화된 경우에도 최초 기동 시 1회 안전하게 시드한다.
 */
@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class PilotSpotSeeder implements ApplicationRunner {

    private static final String PILOT_REGION = "경기광주·남한산성";

    private final CollectibleLocationRepository collectibleLocationRepository;

    @Override
    public void run(ApplicationArguments args) {
        try {
            if (!collectibleLocationRepository.findByRegionAndIsActiveTrue(PILOT_REGION).isEmpty()) {
                return;
            }
            List<CollectibleLocation> spots = List.of(
                    spot("남한산성 수어장대", "남한산성 서쪽 정상에서 서울과 광주를 한눈에 내려다보는 유네스코 세계유산 핵심 전망 포인트", 37.4793, 127.1764, 120.0, LocationCategory.CULTURAL_HERITAGE, Rarity.LEGENDARY, 1000),
                    spot("남한산성 행궁", "조선 시대 임금이 머물던 산성 내 궁궐. 고즈넉한 한옥 마당과 성곽길의 시작점", 37.4790, 127.1818, 100.0, LocationCategory.CULTURAL_HERITAGE, Rarity.EPIC, 500),
                    spot("남한산성 북문 (전승문)", "성곽 트레킹의 백미로 꼽히는 북쪽 성문. 숲길과 돌담이 어우러진 산책 코스", 37.4848, 127.1830, 100.0, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300),
                    spot("남한산성 남문 (지화문)", "남한산성 4대문 중 가장 크고 웅장한 정문. 주말 산책객이 가장 먼저 만나는 관문", 37.4733, 127.1806, 100.0, LocationCategory.LANDMARK, Rarity.COMMON, 150),
                    spot("남한산성 로터리 맛집·카페거리", "백숙과 도토리묵, 산뷰 로스터리 카페가 모여 있는 남한산성 대표 미식 휴식 스팟", 37.4778, 127.1846, 120.0, LocationCategory.TOURIST_SPOT, Rarity.COMMON, 150),
                    spot("화담숲 입구 광장", "사계절 단풍과 수국, 모노레일로 유명한 수도권 대표 힐링 생태 수목원", 37.3384, 127.2916, 150.0, LocationCategory.NATURE, Rarity.LEGENDARY, 1000),
                    spot("곤지암 도자공원", "넓은 조각공원과 잔디광장이 펼쳐진 가족·연인 주말 피크닉 명소", 37.3497, 127.3268, 150.0, LocationCategory.TOURIST_SPOT, Rarity.RARE, 300),
                    spot("경기도자박물관", "조선 백자의 역사를 한눈에 보고 체험할 수 있는 경기광주 대표 문화 공간", 37.3490, 127.3282, 100.0, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300),
                    spot("경안천 습지생태공원", "팔당호로 이어지는 나무 데크와 갈대숲을 따라 걷는 일몰 산책 명소", 37.4694, 127.3106, 150.0, LocationCategory.NATURE, Rarity.EPIC, 500),
                    spot("팔당물안개공원", "강변 자전거길과 물안개 풍경이 아름다운 퇴촌 드라이브 코스 핵심 스팟", 37.4956, 127.3095, 150.0, LocationCategory.NATURE, Rarity.EPIC, 500),
                    spot("천진암 성지", "한국 천주교 발상지이자 고요한 계곡과 숲길이 이어지는 힐링 탐방지", 37.4342, 127.3444, 150.0, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300),
                    spot("퇴촌 토마토거리", "신선한 로컬 토마토 농장과 브런치 카페가 이어지는 주말 드라이브 미식 구간", 37.4702, 127.3119, 150.0, LocationCategory.HIDDEN_GEM, Rarity.COMMON, 150),
                    spot("분원백자자료관", "조선 관요 백자 가마터가 있던 분원리의 도자 문화를 만나는 숨은 명소", 37.4847, 127.3183, 120.0, LocationCategory.HIDDEN_GEM, Rarity.RARE, 300),
                    spot("영은미술관", "경안천변 잔디정원과 현대미술 전시를 함께 즐기는 감성 문화 스팟", 37.4024, 127.2699, 120.0, LocationCategory.HIDDEN_GEM, Rarity.RARE, 300),
                    spot("얼굴박물관", "전통 석인상과 목조 인물상 1,000여 점이 모인 개성 넘치는 테마 박물관", 37.4879, 127.3277, 120.0, LocationCategory.HIDDEN_GEM, Rarity.RARE, 300),
                    spot("청석공원", "경안천을 따라 자전거와 피크닉을 즐기는 경기광주 시민의 도심 휴식처", 37.4063, 127.2584, 150.0, LocationCategory.CITY, Rarity.COMMON, 150),
                    spot("광주 중앙공원", "도심 속에서 가볍게 산책하고 전망을 즐길 수 있는 일상 놀이 스팟", 37.4126, 127.2512, 150.0, LocationCategory.CITY, Rarity.COMMON, 150),
                    spot("율봄식물원", "농촌 테마와 계절 체험, 산책 정원이 어우러진 아이 동반 가족 추천 스팟", 37.4569, 127.3349, 150.0, LocationCategory.NATURE, Rarity.RARE, 300),
                    spot("중대물빛공원", "홍중저수지 수변 데크를 따라 야경과 산책을 즐기는 힐링 호수공원", 37.3917, 127.2248, 150.0, LocationCategory.NATURE, Rarity.COMMON, 150),
                    spot("해공 신익희 선생 생가", "독립운동가 해공 신익희 선생의 발자취가 남아 있는 고즈넉한 한옥 역사 공간", 37.3812, 127.2837, 100.0, LocationCategory.CULTURAL_HERITAGE, Rarity.RARE, 300)
            );
            collectibleLocationRepository.saveAll(spots);
            log.info("Seeded {} pilot play spots for region={}", spots.size(), PILOT_REGION);
        } catch (Exception e) {
            log.warn("Skipped pilot spot seeding: {}", e.getMessage());
        }
    }

    private CollectibleLocation spot(
            String name, String description, double lat, double lng, double radius,
            LocationCategory category, Rarity rarity, int pointReward) {
        return CollectibleLocation.builder()
                .name(name)
                .description(description)
                .latitude(lat)
                .longitude(lng)
                .collectRadius(radius)
                .category(category)
                .rarity(rarity)
                .country("대한민국")
                .city("광주시")
                .region(PILOT_REGION)
                .pointReward(pointReward)
                .isActive(true)
                .isSeasonalEvent(false)
                .build();
    }
}

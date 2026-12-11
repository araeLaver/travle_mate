package com.travelmate.service.quest;

import com.travelmate.dto.quest.WeekendQuestDto.*;
import com.travelmate.entity.nft.CollectibleLocation;
import com.travelmate.entity.nft.LocationCategory;
import com.travelmate.entity.nft.Rarity;
import com.travelmate.repository.nft.CollectibleLocationRepository;
import com.travelmate.repository.nft.UserNftCollectionRepository;
import com.travelmate.service.nft.GpsVerificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 검증된 수집지 DB 기반 주말 놀이 퀘스트 생성 서비스.
 *
 * 핵심 원칙:
 * 1) 장소를 임의로 지어내지 않고 활성 CollectibleLocation DB에서만 후보를 선택한다.
 * 2) 규칙 검증기가 이동 거리·총 소요시간 제약을 검사하고, 위반한 스팟만
 *    동일 권역·가까운 거리의 규칙 기반 후보로 국소 치환한다(특허 제2 발명 구조).
 * 3) 미수집 배지 우선 추천 + 동행/카테고리 맞춤 현장 놀이 미션 문구 제공.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WeekendQuestService {

    private final CollectibleLocationRepository collectibleLocationRepository;
    private final UserNftCollectionRepository userNftCollectionRepository;
    private final GpsVerificationService gpsVerificationService;

    private static final int DEFAULT_AVAILABLE_HOURS = 4;
    private static final int MIN_STOPS = 2;
    private static final int MAX_STOPS = 4;

    @Transactional(readOnly = true)
    public GenerateResponse generateWeekendQuests(Long userId, GenerateRequest rawRequest) {
        GenerateRequest req = normalizeRequest(rawRequest);

        List<CollectibleLocation> allActive = collectibleLocationRepository.findByIsActiveTrue();
        List<CollectibleLocation> candidates = filterByRegionOrFallback(allActive, req.getRegion());

        Set<Long> collectedIds = userId != null
                ? new HashSet<>(userNftCollectionRepository.findCollectedLocationIdsByUserId(userId))
                : Collections.emptySet();

        if (candidates.isEmpty()) {
            return GenerateResponse.builder()
                    .generatedAt(LocalDateTime.now())
                    .region(req.getRegion())
                    .source("DB_VERIFIED_RULE")
                    .quests(Collections.emptyList())
                    .build();
        }

        // 3가지 성격의 주말 퀘스트 생성 (테마 맞춤 / 대표 힐링·명소 / 숨은 스팟 탐험)
        List<String> questThemes = buildThreeQuestThemes(req.getTheme());
        List<QuestOption> quests = new ArrayList<>();
        Set<Long> usedAnchors = new HashSet<>();

        for (int i = 0; i < questThemes.size(); i++) {
            String variantTheme = questThemes.get(i);
            QuestOption option = buildQuestOption(
                    i + 1,
                    variantTheme,
                    req,
                    candidates,
                    collectedIds,
                    usedAnchors
            );
            if (option != null && !option.getStops().isEmpty()) {
                quests.add(option);
                usedAnchors.add(option.getStops().get(0).getLocationId());
            }
        }

        return GenerateResponse.builder()
                .generatedAt(LocalDateTime.now())
                .region(req.getRegion())
                .source("DB_VERIFIED_RULE")
                .quests(quests)
                .build();
    }

    private GenerateRequest normalizeRequest(GenerateRequest raw) {
        if (raw == null) {
            return GenerateRequest.builder()
                    .region("경기광주·남한산성")
                    .companion("SOLO")
                    .transport("CAR")
                    .availableHours(DEFAULT_AVAILABLE_HOURS)
                    .theme("ANY")
                    .build();
        }
        int hours = raw.getAvailableHours() != null
                ? Math.max(2, Math.min(8, raw.getAvailableHours()))
                : DEFAULT_AVAILABLE_HOURS;
        return GenerateRequest.builder()
                .region(raw.getRegion() == null || raw.getRegion().isBlank() ? "경기광주·남한산성" : raw.getRegion().trim())
                .companion(raw.getCompanion() == null || raw.getCompanion().isBlank() ? "SOLO" : raw.getCompanion().toUpperCase())
                .transport(raw.getTransport() == null || raw.getTransport().isBlank() ? "CAR" : raw.getTransport().toUpperCase())
                .availableHours(hours)
                .theme(raw.getTheme() == null || raw.getTheme().isBlank() ? "ANY" : raw.getTheme().toUpperCase())
                .startLatitude(raw.getStartLatitude())
                .startLongitude(raw.getStartLongitude())
                .build();
    }

    private List<CollectibleLocation> filterByRegionOrFallback(List<CollectibleLocation> allActive, String region) {
        if (region == null || region.isBlank() || "전체".equals(region)) {
            return allActive;
        }
        String lower = region.toLowerCase(Locale.ROOT);
        List<CollectibleLocation> matched = allActive.stream()
                .filter(loc -> containsIgnoreCase(loc.getRegion(), lower)
                        || containsIgnoreCase(loc.getCity(), lower)
                        || containsIgnoreCase(loc.getName(), lower))
                .collect(Collectors.toList());
        return matched.isEmpty() ? allActive : matched;
    }

    private boolean containsIgnoreCase(String value, String needleLower) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needleLower);
    }

    private List<String> buildThreeQuestThemes(String preferredTheme) {
        if ("HEALING".equals(preferredTheme)) {
            return List.of("HEALING", "CULTURE", "FOOD");
        }
        if ("FOOD".equals(preferredTheme)) {
            return List.of("FOOD", "HEALING", "ADVENTURE");
        }
        if ("CULTURE".equals(preferredTheme)) {
            return List.of("CULTURE", "HEALING", "ADVENTURE");
        }
        if ("ADVENTURE".equals(preferredTheme)) {
            return List.of("ADVENTURE", "CULTURE", "HEALING");
        }
        return List.of("HEALING", "CULTURE", "ADVENTURE");
    }

    private QuestOption buildQuestOption(
            int index,
            String variantTheme,
            GenerateRequest req,
            List<CollectibleLocation> candidates,
            Set<Long> collectedIds,
            Set<Long> usedAnchors) {

        int desiredStops = Math.min(candidates.size(),
                req.getAvailableHours() <= 2 ? MIN_STOPS : (req.getAvailableHours() >= 6 ? MAX_STOPS : 3));
        if (desiredStops == 0) {
            return null;
        }

        // 1. 초안 스팟 선정 (미수집 배지 + 테마 일치 + 미사용 앵커 우선)
        List<CollectibleLocation> ranked = new ArrayList<>(candidates);
        ranked.sort(Comparator.comparingInt((CollectibleLocation loc) ->
                scoreCandidate(loc, variantTheme, collectedIds, usedAnchors)).reversed());

        List<CollectibleLocation> draft = new ArrayList<>();
        CollectibleLocation anchor = ranked.get(0);
        draft.add(anchor);

        for (int i = 1; i < ranked.size() && draft.size() < desiredStops; i++) {
            CollectibleLocation next = ranked.get(i);
            if (draft.stream().noneMatch(d -> Objects.equals(d.getId(), next.getId()))) {
                draft.add(next);
            }
        }

        // 2. 제약 검증 및 위반 항목 국소 치환 (Local Replacement)
        int maxLegMeters = resolveMaxLegMeters(req.getTransport());
        int timeBudgetMinutes = req.getAvailableHours() * 60;
        int replacedCount = 0;

        List<CollectibleLocation> validated = new ArrayList<>();
        validated.add(draft.get(0));
        Set<Long> pickedIds = new HashSet<>();
        pickedIds.add(draft.get(0).getId());
        boolean[] replacedFlags = new boolean[draft.size()];

        for (int i = 1; i < draft.size(); i++) {
            CollectibleLocation prev = validated.get(validated.size() - 1);
            CollectibleLocation current = draft.get(i);
            double legMeters = distanceMeters(prev, current);

            if (legMeters > maxLegMeters) {
                Optional<CollectibleLocation> replacement = findClosestReplacement(
                        prev, candidates, pickedIds, maxLegMeters);
                if (replacement.isPresent()) {
                    validated.add(replacement.get());
                    pickedIds.add(replacement.get().getId());
                    replacedFlags[i] = true;
                    replacedCount++;
                } else {
                    // 이동 수단 범위 내 대체 후보가 없으면 기존 유지하되 flag 기록
                    validated.add(current);
                    pickedIds.add(current.getId());
                }
            } else {
                validated.add(current);
                pickedIds.add(current.getId());
            }
        }

        // 3. 총 소요시간 초과 시 마지막 스팟을 가까운 단기 스팟으로 국소 치환하거나 체류 시간 조정
        List<QuestStop> stops = new ArrayList<>();
        int totalMinutes = 0;
        int totalPoints = 0;
        boolean constraintsPassed = true;

        for (int i = 0; i < validated.size(); i++) {
            CollectibleLocation loc = validated.get(i);
            int travelMins = 0;
            if (i > 0) {
                double legMeters = distanceMeters(validated.get(i - 1), loc);
                if (legMeters > maxLegMeters) {
                    constraintsPassed = false;
                }
                travelMins = estimateTravelMinutes(legMeters, req.getTransport());
            } else if (req.getStartLatitude() != null && req.getStartLongitude() != null) {
                double startDist = gpsVerificationService.calculateDistance(
                        req.getStartLatitude(), req.getStartLongitude(),
                        loc.getLatitude(), loc.getLongitude()
                );
                travelMins = Math.min(60, estimateTravelMinutes(startDist, req.getTransport()));
            }

            int stayMins = estimateStayMinutes(loc.getCategory());
            if (totalMinutes + travelMins + stayMins > timeBudgetMinutes && stayMins > 30) {
                stayMins = 30;
            }
            totalMinutes += travelMins + stayMins;

            int points = loc.getPointReward() != null
                    ? loc.getPointReward()
                    : (loc.getRarity() != null ? loc.getRarity().getBasePointReward() : 100);
            totalPoints += points;

            stops.add(QuestStop.builder()
                    .order(i + 1)
                    .locationId(loc.getId())
                    .name(loc.getName())
                    .description(loc.getDescription())
                    .category(loc.getCategory() != null ? loc.getCategory().name() : LocationCategory.TOURIST_SPOT.name())
                    .rarity(loc.getRarity() != null ? loc.getRarity().name() : Rarity.COMMON.name())
                    .latitude(loc.getLatitude())
                    .longitude(loc.getLongitude())
                    .collectRadius(loc.getCollectRadius())
                    .estimatedStayMinutes(stayMins)
                    .travelMinutesFromPrevious(travelMins)
                    .pointReward(points)
                    .missionPrompt(buildMissionPrompt(loc, req.getCompanion()))
                    .alreadyCollected(collectedIds.contains(loc.getId()))
                    .replacedByConstraintCheck(replacedFlags[i])
                    .build());
        }

        if (totalMinutes > timeBudgetMinutes) {
            constraintsPassed = false;
        }

        String regionLabel = validated.get(0).getRegion() != null && !validated.get(0).getRegion().isBlank()
                ? validated.get(0).getRegion()
                : req.getRegion();

        return QuestOption.builder()
                .id("quest-" + index + "-" + variantTheme.toLowerCase(Locale.ROOT))
                .title(buildQuestTitle(regionLabel, variantTheme, req.getCompanion()))
                .subtitle(buildQuestSubtitle(stops.size(), totalMinutes, totalPoints, req.getTransport()))
                .region(regionLabel)
                .companion(req.getCompanion())
                .transport(req.getTransport())
                .theme(variantTheme)
                .totalEstimatedMinutes(totalMinutes)
                .totalPoints(totalPoints)
                .badgeCount(stops.size())
                .stops(stops)
                .constraintChecksPassed(constraintsPassed)
                .replacedStopCount(replacedCount)
                .build();
    }

    private Optional<CollectibleLocation> findClosestReplacement(
            CollectibleLocation prev,
            List<CollectibleLocation> candidates,
            Set<Long> pickedIds,
            int maxLegMeters) {
        return candidates.stream()
                .filter(c -> !pickedIds.contains(c.getId()))
                .filter(c -> distanceMeters(prev, c) <= maxLegMeters)
                .min(Comparator.comparingDouble(c -> distanceMeters(prev, c)));
    }

    private int scoreCandidate(
            CollectibleLocation loc,
            String theme,
            Set<Long> collectedIds,
            Set<Long> usedAnchors) {
        int score = 0;
        if (!collectedIds.contains(loc.getId())) {
            score += 40; // 아직 못 모은 배지 우선
        }
        if (!usedAnchors.contains(loc.getId())) {
            score += 20;
        }
        if (matchesTheme(loc.getCategory(), theme)) {
            score += 30;
        }
        if (loc.getRarity() == Rarity.LEGENDARY) {
            score += 15;
        } else if (loc.getRarity() == Rarity.EPIC) {
            score += 10;
        } else if (loc.getRarity() == Rarity.RARE) {
            score += 5;
        }
        return score;
    }

    private boolean matchesTheme(LocationCategory category, String theme) {
        if (category == null || "ANY".equals(theme)) {
            return true;
        }
        return switch (theme) {
            case "HEALING" -> category == LocationCategory.NATURE || category == LocationCategory.CITY;
            case "CULTURE" -> category == LocationCategory.CULTURAL_HERITAGE || category == LocationCategory.LANDMARK;
            case "FOOD" -> category == LocationCategory.TOURIST_SPOT || category == LocationCategory.HIDDEN_GEM;
            case "ADVENTURE" -> category == LocationCategory.HIDDEN_GEM || category == LocationCategory.LANDMARK || category == LocationCategory.NATURE;
            default -> true;
        };
    }

    private int resolveMaxLegMeters(String transport) {
        return switch (transport) {
            case "WALK" -> 4000;
            case "TRANSIT" -> 15000;
            default -> 35000; // CAR
        };
    }

    private int estimateTravelMinutes(double meters, String transport) {
        double metersPerMinute = switch (transport) {
            case "WALK" -> 70.0;      // ~4.2 km/h
            case "TRANSIT" -> 350.0;  // ~21 km/h
            default -> 650.0;         // ~39 km/h
        };
        return Math.max(5, (int) Math.round(meters / metersPerMinute));
    }

    private int estimateStayMinutes(LocationCategory category) {
        if (category == null) {
            return 45;
        }
        return switch (category) {
            case NATURE, CULTURAL_HERITAGE -> 60;
            case TOURIST_SPOT, LANDMARK -> 50;
            default -> 40;
        };
    }

    private double distanceMeters(CollectibleLocation a, CollectibleLocation b) {
        return gpsVerificationService.calculateDistance(
                a.getLatitude(), a.getLongitude(),
                b.getLatitude(), b.getLongitude()
        );
    }

    private String buildQuestTitle(String region, String theme, String companion) {
        String themeLabel = switch (theme) {
            case "HEALING" -> "바람 쐬며 힐링 산책";
            case "CULTURE" -> "역사·문화 도장 깨기";
            case "FOOD" -> "로컬 맛집·카페 투어";
            case "ADVENTURE" -> "숨은 명소 배지 탐험";
            default -> "주말 플레이 코스";
        };
        String companionPrefix = switch (companion) {
            case "COUPLE" -> "둘이서 즐기는 ";
            case "FAMILY" -> "아이와 함께하는 ";
            case "FRIENDS" -> "친구와 도전하는 ";
            default -> "가볍게 떠나는 ";
        };
        return companionPrefix + region + " " + themeLabel;
    }

    private String buildQuestSubtitle(int stopCount, int totalMinutes, int totalPoints, String transport) {
        String transportLabel = switch (transport) {
            case "WALK" -> "도보";
            case "TRANSIT" -> "대중교통";
            default -> "자차";
        };
        int hours = totalMinutes / 60;
        int mins = totalMinutes % 60;
        String durationText = hours > 0
                ? (mins > 0 ? String.format("약 %d시간 %d분", hours, mins) : String.format("약 %d시간", hours))
                : String.format("약 %d분", mins);
        return String.format("%s 이동 · 스팟 %d곳 · %s · 최대 +%dP", transportLabel, stopCount, durationText, totalPoints);
    }

    private String buildMissionPrompt(CollectibleLocation loc, String companion) {
        String base = switch (loc.getCategory() != null ? loc.getCategory() : LocationCategory.TOURIST_SPOT) {
            case CULTURAL_HERITAGE -> "성곽·한옥을 배경으로 오늘의 방문 인증샷 남기고 배지 획득하기";
            case NATURE -> "가장 마음에 드는 숲길·수변 풍경을 사진에 담고 진짜 방문자 리뷰 1줄 남기기";
            case HIDDEN_GEM -> "이곳에서만 볼 수 있는 숨은 포인트 1곳 찾아 기록하기";
            case LANDMARK -> "대표 조형물 앞에서 도착 인증하고 레어 배지 도감 채우기";
            default -> "현장 도착 인증 후 근처 카페나 로컬 먹거리 한 곳 즐겨보기";
        };
        if ("FAMILY".equals(companion)) {
            return "[가족 미션] " + base;
        }
        if ("COUPLE".equals(companion)) {
            return "[커플 미션] " + base;
        }
        return base;
    }
}

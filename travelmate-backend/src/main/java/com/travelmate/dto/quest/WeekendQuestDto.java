package com.travelmate.dto.quest;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * "직접 가서 노는" AI 주말 퀘스트 생성 DTO.
 */
public class WeekendQuestDto {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GenerateRequest {
        private String region;
        /** SOLO, COUPLE, FAMILY, FRIENDS */
        private String companion;
        /** WALK, TRANSIT, CAR */
        private String transport;
        /** 2 ~ 8 hours */
        private Integer availableHours;
        /** HEALING, FOOD, ADVENTURE, CULTURE, ANY */
        private String theme;
        private Double startLatitude;
        private Double startLongitude;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuestStop {
        private int order;
        private Long locationId;
        private String name;
        private String description;
        private String category;
        private String rarity;
        private Double latitude;
        private Double longitude;
        private Double collectRadius;
        private int estimatedStayMinutes;
        private int travelMinutesFromPrevious;
        private int pointReward;
        private String missionPrompt;
        private boolean alreadyCollected;
        private boolean replacedByConstraintCheck;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuestOption {
        private String id;
        private String title;
        private String subtitle;
        private String region;
        private String companion;
        private String transport;
        private String theme;
        private int totalEstimatedMinutes;
        private int totalPoints;
        private int badgeCount;
        private List<QuestStop> stops;
        private boolean constraintChecksPassed;
        private int replacedStopCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GenerateResponse {
        private LocalDateTime generatedAt;
        private String region;
        private String source;
        private List<QuestOption> quests;
    }
}

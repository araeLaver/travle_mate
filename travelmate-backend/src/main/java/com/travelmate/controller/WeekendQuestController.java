package com.travelmate.controller;

import com.travelmate.dto.quest.WeekendQuestDto;
import com.travelmate.security.AuthenticatedUserId;
import com.travelmate.service.quest.WeekendQuestService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * "직접 가서 노는" AI 주말 퀘스트 API 컨트롤러.
 * 비회원도 즉시 주말 놀거리 퀘스트를 받아볼 수 있으며, 로그인 시 미수집 배지를 우선 추천한다.
 */
@RestController
@RequestMapping("/quests")
@RequiredArgsConstructor
public class WeekendQuestController {

    private final WeekendQuestService weekendQuestService;

    @GetMapping("/weekend")
    public ResponseEntity<WeekendQuestDto.GenerateResponse> getWeekendQuests(
            @AuthenticationPrincipal String principal,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) String companion,
            @RequestParam(required = false) String transport,
            @RequestParam(required = false) Integer availableHours,
            @RequestParam(required = false) String theme,
            @RequestParam(required = false) Double startLatitude,
            @RequestParam(required = false) Double startLongitude) {

        Long userId = parseOptionalUserId(principal);
        WeekendQuestDto.GenerateRequest request = WeekendQuestDto.GenerateRequest.builder()
                .region(region)
                .companion(companion)
                .transport(transport)
                .availableHours(availableHours)
                .theme(theme)
                .startLatitude(startLatitude)
                .startLongitude(startLongitude)
                .build();

        return ResponseEntity.ok(weekendQuestService.generateWeekendQuests(userId, request));
    }

    @PostMapping("/weekend")
    public ResponseEntity<WeekendQuestDto.GenerateResponse> generateWeekendQuests(
            @AuthenticationPrincipal String principal,
            @RequestBody(required = false) WeekendQuestDto.GenerateRequest request) {

        Long userId = parseOptionalUserId(principal);
        return ResponseEntity.ok(weekendQuestService.generateWeekendQuests(userId, request));
    }

    private Long parseOptionalUserId(String principal) {
        if (principal == null || "anonymousUser".equals(principal)) {
            return null;
        }
        return AuthenticatedUserId.parse(principal);
    }
}

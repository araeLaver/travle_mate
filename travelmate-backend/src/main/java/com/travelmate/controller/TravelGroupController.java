package com.travelmate.controller;

import com.travelmate.security.AuthenticatedUserId;
import com.travelmate.dto.TravelGroupDto;
import com.travelmate.entity.TravelGroup;
import com.travelmate.service.TravelGroupService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/groups")
@RequiredArgsConstructor
@CrossOrigin(origins = {"${app.cors.allowed-origins:http://localhost:3000}"})
public class TravelGroupController {
    
    private final TravelGroupService travelGroupService;
    
    @PostMapping
    public ResponseEntity<TravelGroupDto.Response> createGroup(
            @AuthenticationPrincipal String userId,
            @Valid @RequestBody TravelGroupDto.CreateRequest request) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        TravelGroupDto.Response response = travelGroupService.createGroup(userIdLong, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
    
    @GetMapping
    public ResponseEntity<List<TravelGroupDto.Response>> getGroups(
            @AuthenticationPrincipal String userId,
            @RequestParam(required = false) TravelGroup.Purpose purpose,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(defaultValue = "10.0") Double radiusKm) {
        // Spring Security supplies the string "anonymousUser" to unauthenticated requests.
        Long currentUserId = userId == null || "anonymousUser".equals(userId)
            ? null : AuthenticatedUserId.parse(userId);
        List<TravelGroupDto.Response> groups =
            travelGroupService.getGroups(purpose, latitude, longitude, radiusKm, currentUserId);
        return ResponseEntity.ok(groups);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<TravelGroupDto.DetailResponse> getGroup(@PathVariable Long id) {
        TravelGroupDto.DetailResponse group = travelGroupService.getGroupDetail(id);
        return ResponseEntity.ok(group);
    }

    /** Share crawlers need recruitment-specific metadata before client JavaScript runs. */
    @GetMapping(value = "/{id}/share", produces = "text/html;charset=UTF-8")
    public ResponseEntity<String> getGroupSharePreview(@PathVariable Long id) {
        TravelGroupDto.DetailResponse group = travelGroupService.getGroupDetail(id);
        String title = escapeHtml(group.getTitle() + " · " + group.getDestination() + " 동행 모집");
        String description = group.getDescription() == null || group.getDescription().isBlank()
            ? group.getDestination() + " 동행 참여자를 모집합니다. 여행 날짜와 모집 인원을 확인해보세요."
            : group.getDescription();
        description = escapeHtml(description);
        String canonical = "https://doorimate.co.kr/groups/" + id;
        String html = "<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\">"
            + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
            + "<title>" + title + " | 두리메이트</title>"
            + "<meta name=\"description\" content=\"" + description + "\">"
            + "<link rel=\"canonical\" href=\"" + canonical + "\">"
            + "<meta property=\"og:type\" content=\"article\"><meta property=\"og:site_name\" content=\"두리메이트\">"
            + "<meta property=\"og:url\" content=\"" + canonical + "\"><meta property=\"og:title\" content=\"" + title + "\">"
            + "<meta property=\"og:description\" content=\"" + description + "\">"
            + "<meta property=\"og:image\" content=\"https://doorimate.co.kr/og-image.png\">"
            + "<meta name=\"twitter:card\" content=\"summary_large_image\"><meta name=\"twitter:title\" content=\"" + title + "\">"
            + "<meta name=\"twitter:description\" content=\"" + description + "\"></head><body>"
            + "<main><h1>" + title + "</h1><p>" + description + "</p><a href=\"" + canonical
            + "\">모집글에서 일정과 참여 방법 보기</a></main></body></html>";
        return ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType("text/html;charset=UTF-8"))
            .header("Cache-Control", "public, max-age=60")
            .header("Vary", "User-Agent").body(html);
    }

    private static String escapeHtml(String value) {
        return value == null ? "" : value.replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
    
    @PostMapping("/{id}/join")
    public ResponseEntity<Void> joinGroup(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        travelGroupService.joinGroup(id, userIdLong);
        return ResponseEntity.ok().build();
    }
    
    @PostMapping("/{id}/leave")
    public ResponseEntity<Void> leaveGroup(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        travelGroupService.leaveGroup(id, userIdLong);
        return ResponseEntity.ok().build();
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<TravelGroupDto.Response> updateGroup(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId,
            @Valid @RequestBody TravelGroupDto.UpdateRequest request) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        TravelGroupDto.Response response = travelGroupService.updateGroup(id, userIdLong, request);
        return ResponseEntity.ok(response);
    }
    
    @PutMapping("/{id}/status")
    public ResponseEntity<Void> updateGroupStatus(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId,
            @RequestParam TravelGroup.Status status) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        travelGroupService.updateGroupStatus(id, userIdLong, status);
        return ResponseEntity.ok().build();
    }
    
    @GetMapping("/my-groups")
    public ResponseEntity<List<TravelGroupDto.Response>> getMyGroups(
            @AuthenticationPrincipal String userId) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        List<TravelGroupDto.Response> myGroups = travelGroupService.getMyGroups(userIdLong);
        return ResponseEntity.ok(myGroups);
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGroup(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        travelGroupService.deleteGroup(id, userIdLong);
        return ResponseEntity.noContent().build();
    }
    
    @PostMapping("/{id}/invite")
    public ResponseEntity<Void> inviteToGroup(
            @PathVariable Long id,
            @AuthenticationPrincipal String userId,
            @Valid @RequestBody TravelGroupDto.InviteRequest request) {
        Long userIdLong = AuthenticatedUserId.parse(userId);
        travelGroupService.inviteToGroup(id, userIdLong, request);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }
    
    @GetMapping("/{id}/members")
    public ResponseEntity<List<TravelGroupDto.MemberResponse>> getGroupMembers(@PathVariable Long id) {
        List<TravelGroupDto.MemberResponse> members = travelGroupService.getGroupMembers(id);
        return ResponseEntity.ok(members);
    }
}

package com.travelmate.controller;

import com.travelmate.service.TravelGroupService;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import java.util.List;
import com.travelmate.dto.TravelGroupDto;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TravelGroupControllerTest {
    private final TravelGroupService service = mock(TravelGroupService.class);
    private final TravelGroupController controller = new TravelGroupController(service);

    @Test
    void anonymousVisitorsCanReadRecruitments() {
        when(service.getGroups(null, null, null, 10.0, null)).thenReturn(List.of());
        assertEquals(200, controller.getGroups("anonymousUser", null, null, null, 10.0).getStatusCode().value());
        verify(service).getGroups(null, null, null, 10.0, null);
    }

    @Test
    void membersReceiveTheirMembershipState() {
        controller.getGroups("42", null, null, null, 10.0);
        verify(service).getGroups(null, null, null, 10.0, 42L);
    }

    @Test
    void invalidMemberPrincipalIsStillRejected() {
        assertThrows(AccessDeniedException.class,
            () -> controller.getGroups("invalid", null, null, null, 10.0));
        verifyNoInteractions(service);
    }

    @Test
    void sharePreviewContainsRecruitmentMetadataAndEscapesUserContent() {
        TravelGroupDto.DetailResponse detail = new TravelGroupDto.DetailResponse();
        detail.setTitle("<여행 & 식사>");
        detail.setDestination("부산");
        detail.setDescription("<script>alert('x')</script> 함께 식사할 분");
        when(service.getGroupDetail(12L)).thenReturn(detail);

        var response = controller.getGroupSharePreview(12L);

        assertEquals(200, response.getStatusCode().value());
        assertTrue(response.getHeaders().getFirst("Content-Type").startsWith("text/html"));
        assertTrue(response.getBody().contains("<title>&lt;여행 &amp; 식사&gt; · 부산 동행 모집 | 두리메이트</title>"));
        assertTrue(response.getBody().contains("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;"));
        assertFalse(response.getBody().contains("<script>alert"));
        assertTrue(response.getBody().contains("https://doorimate.co.kr/groups/12"));
    }
}

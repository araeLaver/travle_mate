package com.travelmate.service;

import com.travelmate.config.AsyncConfig;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import java.time.Duration;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class EmailSignupAsyncTest {
    @Test
    void blockedTokenStorageDoesNotBlockSignupCaller() throws Exception {
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var storage = mock(TokenStorageServiceInterface.class);
        doAnswer(invocation -> {
            started.countDown();
            release.await(5, TimeUnit.SECONDS);
            return null;
        }).when(storage).saveEmailVerificationToken(anyString(), anyString());
        try (var context = new AnnotationConfigApplicationContext()) {
            context.register(AsyncConfig.class);
            context.registerBean(EmailService.class, () -> new EmailService(null, storage));
            context.refresh();
            try {
                assertTimeoutPreemptively(Duration.ofSeconds(1), () ->
                    context.getBean(EmailService.class).queueVerificationEmail("qa@example.com", "QA"));
                assertTrue(started.await(2, TimeUnit.SECONDS));
                assertEquals(1, release.getCount());
            } finally {
                release.countDown();
            }
        }
    }
}

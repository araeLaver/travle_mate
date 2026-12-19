package com.travelmate.config;

import com.travelmate.repository.UserRepository;
import com.travelmate.service.AuthService;
import com.travelmate.service.quest.WeekendQuestService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * prod 프로필에서 lazy-initialization + deferred JPA bootstrap을 유지하면서도
 * 첫 로그인·프로필·주말 퀘스트 요청이 10초 이상 지연되지 않도록 기동 직후 백그라운드에서 핵심 빈과 DB 커넥션을 예열한다.
 */
@Component
@Profile("prod")
@RequiredArgsConstructor
@Slf4j
public class StartupWarmupRunner {

    private final ObjectProvider<AuthService> authServiceProvider;
    private final ObjectProvider<WeekendQuestService> weekendQuestServiceProvider;
    private final ObjectProvider<UserRepository> userRepositoryProvider;

    @EventListener(ApplicationReadyEvent.class)
    public void warmUpAsync() {
        Thread thread = new Thread(() -> {
            long start = System.currentTimeMillis();
            try {
                authServiceProvider.getIfAvailable();
                weekendQuestServiceProvider.getIfAvailable();
                UserRepository repo = userRepositoryProvider.getIfAvailable();
                if (repo != null) {
                    repo.count();
                }
                log.info("Startup warm-up completed in {}ms", System.currentTimeMillis() - start);
            } catch (Exception e) {
                log.warn("Startup warm-up skipped: {}", e.getMessage());
            }
        }, "startup-warmup");
        thread.setDaemon(true);
        thread.start();
    }
}

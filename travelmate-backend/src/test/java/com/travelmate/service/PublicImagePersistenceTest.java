package com.travelmate.service;

import com.travelmate.controller.PublicImageController;
import com.travelmate.dto.UserDto;
import com.travelmate.entity.UploadedFile;
import com.travelmate.entity.User;
import com.travelmate.repository.UploadedFileRepository;
import com.travelmate.repository.UserRepository;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import java.nio.file.Path;
import java.nio.file.Files;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class PublicImagePersistenceTest {
    @TempDir Path directory;

    @Test
    void imageRemainsReadableAfterLocalFileIsRemovedAndServiceRestarts() throws Exception {
        var files = mock(UploadedFileRepository.class);
        var users = mock(UserRepository.class);
        var user = new User(); user.setId(1L);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        var saved = new AtomicReference<UploadedFile>();
        when(files.save(any())).thenAnswer(inv -> { saved.set(inv.getArgument(0)); return saved.get(); });
        var service = service(files, users);
        byte[] bytes = {(byte)0xff, (byte)0xd8, (byte)0xff, (byte)0xe0};
        String url = service.uploadProfileImage(new MockMultipartFile("file", "qa.jpg", "text/html", bytes), 1L);
        assertThat(saved.get().getContent()).isEqualTo(bytes);
        assertThat(user.getProfileImageUrl()).isEqualTo(url);
        Files.delete(directory.resolve(url.substring("/uploads/".length())));
        when(files.findByFileUrl(url)).thenReturn(Optional.of(saved.get()));
        var restarted = service(files, users);
        String name = url.substring(url.lastIndexOf('/') + 1);
        var response = new PublicImageController(restarted).getImage("profiles", name);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getBody()).isEqualTo(bytes);
        assertThat(response.getHeaders().getContentType().toString()).isEqualTo("image/jpeg");
        restarted.deleteFileWithAuth(url, 1L);
        assertThat(user.getProfileImageUrl()).isNull();
        verify(files).delete(saved.get());
    }

    @Test
    void documentsTraversalAndMissingImagesAreNotPublished() {
        var files = mock(UploadedFileRepository.class);
        var service = service(files, mock(UserRepository.class));
        assertThat(service.getPublicImage("documents", "qa.pdf")).isEmpty();
        assertThat(service.getPublicImage("images", "../qa.jpg")).isEmpty();
        when(files.findByFileUrl("/uploads/images/absent.jpg")).thenReturn(Optional.empty());
        assertThat(new PublicImageController(service).getImage("images", "absent.jpg").getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void largeImagesAreRejectedBeforeBeingStored() {
        var files = mock(UploadedFileRepository.class);
        var service = service(files, mock(UserRepository.class));
        byte[] bytes = new byte[2 * 1024 * 1024 + 1];
        bytes[0]=(byte)0xff; bytes[1]=(byte)0xd8; bytes[2]=(byte)0xff;
        assertThatThrownBy(() -> service.uploadProfileImage(new MockMultipartFile("file", "qa.jpg", "image/jpeg", bytes), 1L))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("2MB");
        verifyNoInteractions(files);
    }

    @Test
    void profileAcceptsReturnedUploadUrlButRejectsTraversal() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var request = new UserDto.UpdateProfileRequest();
            request.setProfileImageUrl("/uploads/profiles/profile_1_a-b.png");
            assertThat(factory.getValidator().validate(request)).isEmpty();
            request.setProfileImageUrl("/uploads/profiles/../../private.png");
            assertThat(factory.getValidator().validate(request)).isNotEmpty();
        }
    }

    private FileUploadService service(UploadedFileRepository files, UserRepository users) {
        var service = new FileUploadService(files, users);
        ReflectionTestUtils.setField(service, "uploadPath", directory.toString());
        ReflectionTestUtils.setField(service, "uploadDir", directory);
        ReflectionTestUtils.setField(service, "maxFileSize", 10485760L);
        return service;
    }
}

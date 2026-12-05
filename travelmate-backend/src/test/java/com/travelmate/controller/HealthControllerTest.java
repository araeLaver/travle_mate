package com.travelmate.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class HealthControllerTest {
    private final DataSource dataSource = mock(DataSource.class);
    private final Connection connection = mock(Connection.class);
    private final Statement statement = mock(Statement.class);
    private final ResultSet result = mock(ResultSet.class);
    private final HealthController controller = new HealthController();

    @BeforeEach
    void setup() throws Exception {
        ReflectionTestUtils.setField(controller, "dataSource", dataSource);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.createStatement()).thenReturn(statement);
        when(statement.executeQuery("SELECT 1")).thenReturn(result);
        when(result.next()).thenReturn(true);
        when(result.getInt(1)).thenReturn(1);
    }

    @Test
    void readinessChecksActualQueryAndClosesResources() throws Exception {
        assertEquals(200, controller.readiness().getStatusCode().value());
        verify(statement).setQueryTimeout(3);
        verify(result).close();
        verify(statement).close();
        verify(connection).close();
    }

    @Test
    void readinessRejectsConnectionFailure() throws Exception {
        when(dataSource.getConnection()).thenThrow(new SQLException("unavailable"));
        assertEquals(503, controller.readiness().getStatusCode().value());
    }

    @Test
    void readinessRejectsStaleConnectionAndClosesIt() throws Exception {
        when(statement.executeQuery("SELECT 1")).thenThrow(new SQLException("stale connection"));
        assertEquals(503, controller.readiness().getStatusCode().value());
        verify(statement).close();
        verify(connection).close();
    }

    @Test
    void readinessRejectsEmptyResult() throws Exception {
        when(result.next()).thenReturn(false);
        assertEquals(503, controller.readiness().getStatusCode().value());
    }

    @Test
    void livenessDoesNotRequireDatabase() {
        assertEquals(200, controller.liveness().getStatusCode().value());
        verifyNoInteractions(dataSource);
    }
}

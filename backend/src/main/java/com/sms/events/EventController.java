package com.sms.events;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public List<EventSummary> list() {
        return eventService.listEvents();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public EventSummary create(@Valid @RequestBody CreateEventRequest req) {
        return eventService.createEvent(req);
    }

    @DeleteMapping("/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public void delete(@PathVariable UUID eventId) {
        eventService.deleteEvent(eventId);
    }

    public record CreateEventRequest(
            @NotBlank String title,
            @NotNull LocalDate eventDate,
            @NotBlank String category,
            String description
    ) {}

    public record EventSummary(
            UUID id,
            String title,
            LocalDate eventDate,
            String category,
            String description
    ) {}
}

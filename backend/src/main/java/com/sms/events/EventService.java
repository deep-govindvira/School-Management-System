package com.sms.events;

import com.sms.audit.AuditService;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class EventService {

    private static final Set<String> VALID_CATEGORIES = Set.of("HOLIDAY", "EXAM", "PTM", "EVENT");

    private final SchoolEventRepository eventRepository;
    private final AuditService auditService;

    public EventService(
            SchoolEventRepository eventRepository,
            AuditService auditService) {
        this.eventRepository = eventRepository;
        this.auditService = auditService;
    }

    public List<EventController.EventSummary> listEvents() {
        return eventRepository.findAllByOrderByEventDateAsc().stream()
                .map(EventService::toSummary)
                .toList();
    }

    @Transactional
    public EventController.EventSummary createEvent(EventController.CreateEventRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        String category = req.category().trim().toUpperCase();
        if (!VALID_CATEGORIES.contains(category)) {
            throw new IllegalArgumentException("Category must be HOLIDAY, EXAM, PTM, or EVENT");
        }

        SchoolEvent ev = new SchoolEvent();
        ev.setId(UUID.randomUUID());
        ev.setTenantId(tenantId);
        ev.setTitle(req.title().trim());
        ev.setEventDate(req.eventDate());
        ev.setCategory(category);
        ev.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        ev.setCreatedByUserId(actor != null ? actor.userId() : null);
        SchoolEvent saved = eventRepository.save(ev);

        auditService.record("SCHOOL_EVENT_CREATED", "SCHOOL_EVENT", saved.getId().toString(),
                "Added calendar " + saved.getCategory() + ": '" + saved.getTitle() + "' on " + saved.getEventDate());
        return toSummary(saved);
    }

    @Transactional
    public void deleteEvent(UUID eventId) {
        SchoolEvent ev = eventRepository.findById(eventId)
                .orElseThrow(() -> new DomainNotFoundException("School event not found"));
        eventRepository.delete(ev);
        auditService.record("SCHOOL_EVENT_DELETED", "SCHOOL_EVENT", eventId.toString(),
                "Deleted calendar event '" + ev.getTitle() + "'");
    }

    private static EventController.EventSummary toSummary(SchoolEvent ev) {
        return new EventController.EventSummary(
                ev.getId(), ev.getTitle(), ev.getEventDate(), ev.getCategory(), ev.getDescription());
    }
}

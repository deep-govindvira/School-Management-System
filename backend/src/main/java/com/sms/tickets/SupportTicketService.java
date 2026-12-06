package com.sms.tickets;

import com.sms.audit.AuditService;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SupportTicketService {

    private static final Set<String> VALID_CATEGORIES = Set.of("FEES", "ACADEMIC", "LIBRARY", "FACILITY", "OTHER");
    private static final Set<String> VALID_STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED");

    private final SupportTicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public SupportTicketService(
            SupportTicketRepository ticketRepository,
            UserRepository userRepository,
            AuditService auditService) {
        this.ticketRepository = ticketRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public List<SupportTicketController.TicketSummary> listTickets() {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isLeader = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL"));

        List<SupportTicket> tickets = isLeader
                ? ticketRepository.findAllByOrderByCreatedAtDesc()
                : (actor == null ? List.of() : ticketRepository.findByCreatedByUserIdOrderByCreatedAtDesc(actor.userId()));

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        return tickets.stream()
                .map(t -> toSummary(t, usersById))
                .toList();
    }

    @Transactional
    public SupportTicketController.TicketSummary createTicket(SupportTicketController.CreateTicketRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            throw new AccessDeniedException("Not authenticated");
        }
        String category = req.category().trim().toUpperCase();
        if (!VALID_CATEGORIES.contains(category)) {
            throw new IllegalArgumentException("Category must be FEES, ACADEMIC, LIBRARY, FACILITY, or OTHER");
        }

        SupportTicket t = new SupportTicket();
        t.setId(UUID.randomUUID());
        t.setTenantId(tenantId);
        t.setCreatedByUserId(actor.userId());
        t.setCategory(category);
        t.setSubject(req.subject().trim());
        t.setDescription(req.description().trim());
        t.setStatus("OPEN");
        SupportTicket saved = ticketRepository.saveAndFlush(t);

        auditService.record("TICKET_CREATED", "SUPPORT_TICKET", saved.getId().toString(),
                "[" + category + "] " + saved.getSubject());

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, usersById);
    }

    @Transactional
    public SupportTicketController.TicketSummary updateStatus(
            UUID ticketId, SupportTicketController.UpdateTicketStatusRequest req) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        String nextStatus = req.status().trim().toUpperCase();
        if (!VALID_STATUSES.contains(nextStatus)) {
            throw new IllegalArgumentException("Status must be OPEN, IN_PROGRESS, or RESOLVED");
        }

        SupportTicket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new DomainNotFoundException("Support ticket not found"));
        t.setStatus(nextStatus);
        t.setResolutionNote(req.resolutionNote() != null && !req.resolutionNote().isBlank()
                ? req.resolutionNote().trim() : null);
        if ("RESOLVED".equals(nextStatus)) {
            t.setResolvedByUserId(actor != null ? actor.userId() : null);
            t.setResolvedAt(OffsetDateTime.now());
        }
        SupportTicket saved = ticketRepository.saveAndFlush(t);

        auditService.record("TICKET_UPDATED", "SUPPORT_TICKET", saved.getId().toString(),
                "Updated '" + saved.getSubject() + "' -> " + nextStatus);

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        return toSummary(saved, usersById);
    }

    @Transactional
    public void deleteTicket(UUID ticketId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        SupportTicket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new DomainNotFoundException("Support ticket not found"));

        boolean isLeader = actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL"));
        boolean isOwner = actor != null && t.getCreatedByUserId().equals(actor.userId());
        if (!isLeader && !isOwner) {
            throw new AccessDeniedException("Not authorized to delete this ticket");
        }
        if (!isLeader && !"OPEN".equals(t.getStatus())) {
            throw new DomainConflictException("Only open tickets can be withdrawn");
        }
        ticketRepository.delete(t);
        auditService.record("TICKET_DELETED", "SUPPORT_TICKET", ticketId.toString(),
                "Deleted ticket '" + t.getSubject() + "'");
    }

    private static SupportTicketController.TicketSummary toSummary(SupportTicket t, Map<UUID, User> usersById) {
        User creator = usersById.get(t.getCreatedByUserId());
        User resolver = t.getResolvedByUserId() != null ? usersById.get(t.getResolvedByUserId()) : null;
        return new SupportTicketController.TicketSummary(
                t.getId(),
                t.getCreatedByUserId(),
                creator != null ? creator.getFullName() : "Member",
                creator != null ? creator.getEmail() : "",
                t.getCategory(),
                t.getSubject(),
                t.getDescription(),
                t.getStatus(),
                t.getResolutionNote(),
                resolver != null ? resolver.getFullName() : null,
                t.getResolvedAt(),
                t.getCreatedAt()
        );
    }
}

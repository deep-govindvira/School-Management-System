package com.sms.tickets;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/school/tickets")
public class SupportTicketController {

    private final SupportTicketService ticketService;

    public SupportTicketController(SupportTicketService ticketService) {
        this.ticketService = ticketService;
    }

    @GetMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public List<TicketSummary> list() {
        return ticketService.listTickets();
    }

    @PostMapping
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public TicketSummary create(@Valid @RequestBody CreateTicketRequest req) {
        return ticketService.createTicket(req);
    }

    @PutMapping("/{ticketId}/status")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public TicketSummary updateStatus(
            @PathVariable UUID ticketId,
            @Valid @RequestBody UpdateTicketStatusRequest req) {
        return ticketService.updateStatus(ticketId, req);
    }

    @DeleteMapping("/{ticketId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("!hasRole('SUPER_ADMIN')")
    public void delete(@PathVariable UUID ticketId) {
        ticketService.deleteTicket(ticketId);
    }

    public record CreateTicketRequest(
            @NotBlank String category,
            @NotBlank String subject,
            @NotBlank String description
    ) {}

    public record UpdateTicketStatusRequest(
            @NotBlank String status,
            String resolutionNote
    ) {}

    public record TicketSummary(
            UUID id,
            UUID createdByUserId,
            String createdByName,
            String createdByEmail,
            String category,
            String subject,
            String description,
            String status,
            String resolutionNote,
            String resolvedByName,
            OffsetDateTime resolvedAt,
            OffsetDateTime createdAt
    ) {}
}

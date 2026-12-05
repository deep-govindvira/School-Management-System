package com.sms.academic;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TimetableSlotRepository extends JpaRepository<TimetableSlot, UUID> {
    List<TimetableSlot> findBySectionIdOrderByDayOfWeekAscPeriodNoAsc(UUID sectionId);
    List<TimetableSlot> findBySectionIdInOrderByDayOfWeekAscPeriodNoAsc(List<UUID> sectionIds);
    List<TimetableSlot> findAllByOrderBySectionIdAscDayOfWeekAscPeriodNoAsc();
    Optional<TimetableSlot> findBySectionIdAndDayOfWeekAndPeriodNo(UUID sectionId, String dayOfWeek, int periodNo);
}

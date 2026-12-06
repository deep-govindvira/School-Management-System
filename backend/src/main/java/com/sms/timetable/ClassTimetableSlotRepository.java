package com.sms.timetable;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ClassTimetableSlotRepository extends JpaRepository<ClassTimetableSlot, UUID> {
    List<ClassTimetableSlot> findByClassIdOrderByPeriodNoAsc(UUID classId);

    List<ClassTimetableSlot> findByClassIdInOrderByPeriodNoAsc(List<UUID> classIds);

    boolean existsByClassIdAndDayOfWeekAndPeriodNo(UUID classId, String dayOfWeek, int periodNo);
}

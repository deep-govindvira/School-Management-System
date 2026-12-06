package com.sms.notices;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SchoolNoticeRepository extends JpaRepository<SchoolNotice, UUID> {
    List<SchoolNotice> findAllByOrderByCreatedAtDesc();
}

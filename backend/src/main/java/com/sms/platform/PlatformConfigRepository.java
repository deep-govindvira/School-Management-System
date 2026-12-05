package com.sms.platform;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlatformConfigRepository extends JpaRepository<PlatformConfig, String> {
    List<PlatformConfig> findAllByOrderByConfigKeyAsc();
}

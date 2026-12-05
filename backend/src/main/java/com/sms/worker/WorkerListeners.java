package com.sms.worker;

import io.awspring.cloud.sqs.annotation.SqsListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "sms.worker.enabled", havingValue = "true")
public class WorkerListeners {

    private final WorkerService workerService;

    public WorkerListeners(WorkerService workerService) {
        this.workerService = workerService;
    }

    @SqsListener("${sms.aws.sqs.notifications-queue}")
    public void handleNotification(String rawMessage) {
        workerService.processNotification(rawMessage);
    }

    @SqsListener("${sms.aws.sqs.report-cards-queue}")
    public void handleReportCardGeneration(String rawMessage) {
        workerService.processReportCard(rawMessage);
    }
}

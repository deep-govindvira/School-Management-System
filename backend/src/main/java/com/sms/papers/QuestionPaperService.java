package com.sms.papers;

import com.sms.ai.AiRateLimiter;
import com.sms.ai.GeminiClient;
import com.sms.ai.KnowledgeChunkService;
import com.sms.audit.AuditService;
import com.sms.classes.SchoolClass;
import com.sms.classes.SchoolClassRepository;
import com.sms.enrollments.StudentEnrollment;
import com.sms.enrollments.StudentEnrollmentRepository;
import com.sms.identity.User;
import com.sms.identity.UserRepository;
import com.sms.shared.error.GlobalExceptionHandler.DomainConflictException;
import com.sms.shared.error.GlobalExceptionHandler.DomainNotFoundException;
import com.sms.shared.tenant.TenantContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class QuestionPaperService {

    private static final Logger log = LoggerFactory.getLogger(QuestionPaperService.class);
    private static final Set<String> VALID_TYPES = Set.of("MCQ", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER", "LONG_ANSWER");
    private static final Set<String> VALID_DIFFICULTIES = Set.of("EASY", "MEDIUM", "HARD");
    private static final Set<String> OBJECTIVE_TYPES = Set.of("MCQ", "TRUE_FALSE", "FILL_BLANK");

    private final QuestionPaperRepository paperRepository;
    private final QuestionPaperItemRepository itemRepository;
    private final QuestionPaperSubmissionRepository submissionRepository;
    private final QuestionPaperSubmissionAnswerRepository answerRepository;
    private final SchoolClassRepository classRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final DocumentTextExtractor documentTextExtractor;
    private final GeminiClient geminiClient;
    private final AiRateLimiter rateLimiter;
    private final KnowledgeChunkService knowledgeChunkService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public QuestionPaperService(
            QuestionPaperRepository paperRepository,
            QuestionPaperItemRepository itemRepository,
            QuestionPaperSubmissionRepository submissionRepository,
            QuestionPaperSubmissionAnswerRepository answerRepository,
            SchoolClassRepository classRepository,
            StudentEnrollmentRepository enrollmentRepository,
            UserRepository userRepository,
            DocumentTextExtractor documentTextExtractor,
            GeminiClient geminiClient,
            AiRateLimiter rateLimiter,
            KnowledgeChunkService knowledgeChunkService,
            AuditService auditService,
            ObjectMapper objectMapper) {
        this.paperRepository = paperRepository;
        this.itemRepository = itemRepository;
        this.submissionRepository = submissionRepository;
        this.answerRepository = answerRepository;
        this.classRepository = classRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.documentTextExtractor = documentTextExtractor;
        this.geminiClient = geminiClient;
        this.rateLimiter = rateLimiter;
        this.knowledgeChunkService = knowledgeChunkService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    public QuestionPaperController.PapersOverview listOverview(UUID requestedClassId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = isStaff(actor);
        List<SchoolClass> allClasses = classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc();
        Map<UUID, SchoolClass> classesById = allClasses.stream().collect(Collectors.toMap(SchoolClass::getId, c -> c));
        List<SchoolClass> visibleClasses = resolveVisibleClasses(actor, allClasses);
        Set<UUID> visibleClassIds = visibleClasses.stream().map(SchoolClass::getId).collect(Collectors.toSet());

        List<QuestionPaper> papers;
        if (isStaff) {
            if (requestedClassId != null) {
                papers = paperRepository.findByClassIdOrderByCreatedAtDesc(requestedClassId);
            } else {
                papers = paperRepository.findAllByOrderByCreatedAtDesc();
            }
        } else {
            List<UUID> queryClasses = requestedClassId != null && visibleClassIds.contains(requestedClassId)
                    ? List.of(requestedClassId)
                    : visibleClasses.stream().map(SchoolClass::getId).toList();
            papers = queryClasses.isEmpty()
                    ? List.of()
                    : paperRepository.findByClassIdInAndStatusOrderByCreatedAtDesc(queryClasses, "PUBLISHED");
        }

        List<UUID> paperIds = papers.stream().map(QuestionPaper::getId).toList();
        Map<UUID, List<QuestionPaperItem>> itemsByPaper = paperIds.isEmpty()
                ? Map.of()
                : itemRepository.findByPaperIdIn(paperIds).stream().collect(Collectors.groupingBy(QuestionPaperItem::getPaperId));

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        Map<UUID, QuestionPaperSubmission> studentSubsByPaper = new HashMap<>();
        if (!isStaff && actor != null && !paperIds.isEmpty()) {
            List<UUID> myEnrollmentIds = resolveEnrollmentIds(actor);
            if (!myEnrollmentIds.isEmpty()) {
                for (QuestionPaperSubmission sub : submissionRepository.findByPaperIdInAndEnrollmentIdIn(paperIds, myEnrollmentIds)) {
                    studentSubsByPaper.putIfAbsent(sub.getPaperId(), sub);
                }
            }
        }

        List<QuestionPaperController.PaperSummary> summaries = papers.stream()
                .map(p -> {
                    List<QuestionPaperItem> pItems = itemsByPaper.getOrDefault(p.getId(), List.of());
                    int approvedCount = (int) pItems.stream().filter(QuestionPaperItem::isApproved).count();
                    int itemCount = isStaff ? pItems.size() : approvedCount;
                    int subCount = isStaff ? submissionRepository.findByPaperIdOrderBySubmittedAtDesc(p.getId()).size() : 0;
                    SchoolClass sc = classesById.get(p.getClassId());
                    User creator = p.getCreatedByUserId() != null ? usersById.get(p.getCreatedByUserId()) : null;
                    QuestionPaperSubmission mySub = studentSubsByPaper.get(p.getId());
                    return new QuestionPaperController.PaperSummary(
                            p.getId(),
                            p.getClassId(),
                            sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                            p.getSubjectName(),
                            p.getTitle(),
                            p.getInstructions(),
                            p.getSourceFileName(),
                            p.getDurationMinutes(),
                            p.getTotalMarks(),
                            p.getStatus(),
                            p.isQuizEnabled(),
                            p.isShowAnswersToStudents(),
                            itemCount,
                            approvedCount,
                            subCount,
                            mySub != null ? mySub.getId() : null,
                            mySub != null ? mySub.getTotalScore() : null,
                            mySub != null ? mySub.getMaxScore() : null,
                            mySub != null ? mySub.getStatus() : null,
                            creator != null ? creator.getFullName() : "Teacher",
                            p.getPublishedAt(),
                            p.getCreatedAt()
                    );
                })
                .toList();

        List<QuestionPaperController.ClassOption> classOptions = visibleClasses.stream()
                .map(c -> new QuestionPaperController.ClassOption(c.getId(), c.getGradeName() + " - " + c.getSectionName()))
                .toList();

        return new QuestionPaperController.PapersOverview(geminiClient.isConfigured(), classOptions, summaries);
    }

    public QuestionPaperController.PaperDetail getPaperDetail(UUID paperId) {
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        boolean isStaff = isStaff(actor);
        QuestionPaper paper = requireVisiblePaper(paperId, actor, isStaff);

        SchoolClass sc = classRepository.findById(paper.getClassId()).orElse(null);
        List<QuestionPaperItem> rawItems = isStaff
                ? itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paper.getId())
                : itemRepository.findByPaperIdAndApprovedTrueOrderBySortOrderAscCreatedAtAsc(paper.getId());

        boolean exposeAnswers = isStaff || paper.isShowAnswersToStudents();
        List<QuestionPaperController.PaperItemDto> items = rawItems.stream()
                .map(it -> toItemDto(it, exposeAnswers))
                .toList();

        QuestionPaperController.SubmissionDetail mySubmission = null;
        if (!isStaff && actor != null) {
            List<UUID> myEnrollmentIds = resolveEnrollmentIds(actor);
            for (UUID enId : myEnrollmentIds) {
                var opt = submissionRepository.findByPaperIdAndEnrollmentId(paper.getId(), enId);
                if (opt.isPresent()) {
                    mySubmission = toSubmissionDetail(opt.get(), rawItems, exposeAnswers);
                    break;
                }
            }
        }

        return new QuestionPaperController.PaperDetail(
                paper.getId(),
                paper.getClassId(),
                sc != null ? sc.getGradeName() + " - " + sc.getSectionName() : "",
                paper.getSubjectName(),
                paper.getTitle(),
                paper.getInstructions(),
                paper.getSourceFileName(),
                paper.getDurationMinutes(),
                paper.getTotalMarks(),
                paper.getStatus(),
                paper.isQuizEnabled(),
                paper.isShowAnswersToStudents(),
                items,
                mySubmission
        );
    }

    @Transactional
    public QuestionPaperController.PaperDetail generateFromUpload(
            UUID classId,
            String subjectName,
            String title,
            String instructions,
            int questionCount,
            String questionTypesCsv,
            String difficulty,
            int durationMinutes,
            String focusPrompt,
            MultipartFile file) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor != null) {
            rateLimiter.checkAndIncrement(tenantId, actor.userId());
        }

        SchoolClass sc = classRepository.findById(classId)
                .orElseThrow(() -> new DomainNotFoundException("Selected class not found"));
        String cleanSubject = requireNonBlank(subjectName, "Subject is required");
        int count = Math.max(1, Math.min(25, questionCount));
        int duration = Math.max(5, Math.min(180, durationMinutes));
        String diffLabel = normalizeDifficultyPref(difficulty);
        List<String> requestedTypes = parseRequestedTypes(questionTypesCsv);

        DocumentTextExtractor.ExtractedSource extracted = documentTextExtractor.extractForGemini(file);

        String systemPrompt = """
                You are an experienced Indian CBSE/ICSE school question-paper setter and subject teacher.
                Analyze the uploaded study material (image, PDF, Word document, or notes) thoroughly and generate an accurate, age-appropriate set of questions and model answers grounded strictly in the uploaded material and standard curriculum context for that topic.
                Rules:
                - Create exactly %d questions covering key concepts from the source material.
                - Use only these questionType values: %s.
                - Target difficulty: %s.
                - For MCQ: always provide exactly 4 distinct plausible options in `options`, and `answerKey` MUST exactly equal one of those option strings.
                - For TRUE_FALSE: always provide options ["True", "False"] and `answerKey` must be "True" or "False".
                - For FILL_BLANK: include a clear blank (`______`) in `questionText`, set `options` to [], and set `answerKey` to the exact missing word/phrase.
                - For SHORT_ANSWER (2-3 marks) and LONG_ANSWER (4-5 marks): set `options` to [] and write a clear marking-scheme model answer in `answerKey`.
                - Provide a brief helpful `explanation` for every question.
                """.formatted(count, String.join(", ", requestedTypes), diffLabel);

        String userInstructionText = """
                Class: %s
                Subject: %s
                Preferred Title: %s
                Extra Teacher Focus / Instructions: %s
                Generate the structured question paper JSON now.
                """.formatted(
                sc.getGradeName() + " - " + sc.getSectionName(),
                cleanSubject,
                title != null && !title.isBlank() ? title.trim() : "Auto-generate concise exam title",
                focusPrompt != null && !focusPrompt.isBlank() ? focusPrompt.trim() : "Cover core concepts evenly"
        );

        List<Map<String, Object>> parts = List.of(
                extracted.geminiPart(),
                Map.of("text", userInstructionText)
        );

        String rawJson = geminiClient.generateJsonWithParts(systemPrompt, parts, buildPaperSchema());
        GeneratedPaperPayload payload = parseGeneratedPayload(rawJson);

        QuestionPaper paper = new QuestionPaper();
        paper.setTenantId(tenantId);
        paper.setClassId(sc.getId());
        paper.setCreatedByUserId(actor != null ? actor.userId() : null);
        paper.setSubjectName(cleanSubject);
        paper.setTitle(title != null && !title.isBlank()
                ? title.trim()
                : (payload.title() != null && !payload.title().isBlank() ? payload.title().trim() : cleanSubject + " Assessment"));
        paper.setInstructions(instructions != null && !instructions.isBlank()
                ? instructions.trim()
                : (payload.instructions() != null && !payload.instructions().isBlank()
                        ? payload.instructions().trim()
                        : "Read each question carefully before answering."));
        paper.setSourceFileName(extracted.fileName());
        paper.setSourceMimeType(extracted.mimeType());
        paper.setDurationMinutes(duration);
        paper.setStatus("DRAFT");
        paper.setQuizEnabled(true);
        paper.setShowAnswersToStudents(false);
        QuestionPaper savedPaper = paperRepository.save(paper);

        List<QuestionPaperItem> savedItems = new ArrayList<>();
        int sort = 1;
        int totalMarks = 0;
        if (payload.questions() != null) {
            for (GeneratedQuestion q : payload.questions()) {
                if (q.questionText() == null || q.questionText().isBlank() || q.answerKey() == null || q.answerKey().isBlank()) {
                    continue;
                }
                String qType = normalizeQuestionType(q.questionType());
                String qDiff = normalizeItemDifficulty(q.difficulty());
                int marks = Math.max(1, Math.min(20, q.marks() != null ? q.marks() : defaultMarksFor(qType)));
                List<String> options = normalizeOptions(qType, q.options());

                QuestionPaperItem item = new QuestionPaperItem();
                item.setTenantId(tenantId);
                item.setPaperId(savedPaper.getId());
                item.setSortOrder(sort++);
                item.setQuestionType(qType);
                item.setDifficulty(qDiff);
                item.setMarks(marks);
                item.setQuestionText(q.questionText().trim());
                item.setOptionsJson(options.isEmpty() ? null : writeJson(options));
                item.setAnswerKey(q.answerKey().trim());
                item.setExplanation(q.explanation() != null ? q.explanation().trim() : null);
                item.setApproved(false);
                savedItems.add(itemRepository.save(item));
                totalMarks += marks;
            }
        }
        savedPaper.setTotalMarks(totalMarks);
        paperRepository.save(savedPaper);

        auditService.record("QUESTION_PAPER_AI_GENERATED", "QUESTION_PAPER", savedPaper.getId().toString(),
                "Generated " + savedItems.size() + " draft Q&As from '" + extracted.fileName() + "' for " + cleanSubject);

        return getPaperDetail(savedPaper.getId());
    }

    @Transactional
    public QuestionPaperController.PaperDetail createManualPaper(QuestionPaperController.CreatePaperRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        SchoolClass sc = classRepository.findById(req.classId())
                .orElseThrow(() -> new DomainNotFoundException("Class not found"));

        QuestionPaper paper = new QuestionPaper();
        paper.setTenantId(tenantId);
        paper.setClassId(sc.getId());
        paper.setCreatedByUserId(actor != null ? actor.userId() : null);
        paper.setSubjectName(req.subjectName().trim());
        paper.setTitle(req.title().trim());
        paper.setInstructions(req.instructions() != null ? req.instructions().trim() : "Answer all approved questions.");
        paper.setDurationMinutes(req.durationMinutes() != null ? Math.max(5, Math.min(180, req.durationMinutes())) : 30);
        paper.setStatus("DRAFT");
        paper.setQuizEnabled(true);
        paper.setShowAnswersToStudents(false);
        QuestionPaper saved = paperRepository.save(paper);

        auditService.record("QUESTION_PAPER_CREATED", "QUESTION_PAPER", saved.getId().toString(),
                "Created manual draft question paper '" + saved.getTitle() + "'");
        return getPaperDetail(saved.getId());
    }

    @Transactional
    public QuestionPaperController.PaperDetail updatePaper(UUID paperId, QuestionPaperController.UpdatePaperRequest req) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        if (req.title() != null && !req.title().isBlank()) paper.setTitle(req.title().trim());
        if (req.subjectName() != null && !req.subjectName().isBlank()) paper.setSubjectName(req.subjectName().trim());
        if (req.instructions() != null) paper.setInstructions(req.instructions().trim());
        if (req.durationMinutes() != null) paper.setDurationMinutes(Math.max(5, Math.min(180, req.durationMinutes())));
        if (req.quizEnabled() != null) paper.setQuizEnabled(req.quizEnabled());
        if (req.showAnswersToStudents() != null) paper.setShowAnswersToStudents(req.showAnswersToStudents());
        paperRepository.save(paper);
        syncRagIfPublished(paper);
        return getPaperDetail(paper.getId());
    }

    @Transactional
    public QuestionPaperController.PaperDetail publishPaper(UUID paperId, boolean publish) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        List<QuestionPaperItem> items = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paper.getId());
        if (publish) {
            List<QuestionPaperItem> approved = items.stream().filter(QuestionPaperItem::isApproved).toList();
            if (approved.isEmpty()) {
                throw new IllegalArgumentException("Approve at least one question before publishing to students.");
            }
            paper.setTotalMarks(approved.stream().mapToInt(QuestionPaperItem::getMarks).sum());
            paper.setStatus("PUBLISHED");
            if (paper.getPublishedAt() == null) {
                paper.setPublishedAt(Instant.now());
            }
            paperRepository.save(paper);
            syncRagIfPublished(paper);
            auditService.record("QUESTION_PAPER_PUBLISHED", "QUESTION_PAPER", paper.getId().toString(),
                    "Published '" + paper.getTitle() + "' (" + approved.size() + " questions, " + paper.getTotalMarks() + " marks)");
        } else {
            paper.setStatus("DRAFT");
            paper.setTotalMarks(items.stream().mapToInt(QuestionPaperItem::getMarks).sum());
            paperRepository.save(paper);
            knowledgeChunkService.deleteSourceChunk(paper.getTenantId(), "QUESTION_PAPER", paper.getId());
            auditService.record("QUESTION_PAPER_UNPUBLISHED", "QUESTION_PAPER", paper.getId().toString(),
                    "Moved '" + paper.getTitle() + "' back to Draft");
        }
        return getPaperDetail(paper.getId());
    }

    @Transactional
    public void deletePaper(UUID paperId) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        knowledgeChunkService.deleteSourceChunk(paper.getTenantId(), "QUESTION_PAPER", paper.getId());
        paperRepository.delete(paper);
        auditService.record("QUESTION_PAPER_DELETED", "QUESTION_PAPER", paperId.toString(),
                "Deleted question paper '" + paper.getTitle() + "'");
    }

    @Transactional
    public QuestionPaperController.PaperDetail upsertItem(
            UUID paperId, UUID itemId, QuestionPaperController.UpsertItemRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        List<QuestionPaperItem> existing = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paperId);

        QuestionPaperItem item;
        if (itemId != null) {
            item = itemRepository.findById(itemId)
                    .filter(it -> it.getPaperId().equals(paperId))
                    .orElseThrow(() -> new DomainNotFoundException("Question item not found"));
        } else {
            item = new QuestionPaperItem();
            item.setTenantId(tenantId);
            item.setPaperId(paperId);
            item.setSortOrder(existing.size() + 1);
            item.setApproved(true);
        }

        String qType = normalizeQuestionType(req.questionType());
        item.setQuestionType(qType);
        item.setDifficulty(normalizeItemDifficulty(req.difficulty()));
        item.setMarks(req.marks() != null ? Math.max(1, Math.min(20, req.marks())) : defaultMarksFor(qType));
        item.setQuestionText(req.questionText().trim());
        List<String> options = normalizeOptions(qType, req.options());
        item.setOptionsJson(options.isEmpty() ? null : writeJson(options));
        item.setAnswerKey(req.answerKey().trim());
        item.setExplanation(req.explanation() != null && !req.explanation().isBlank() ? req.explanation().trim() : null);
        if (req.sortOrder() != null) item.setSortOrder(Math.max(1, req.sortOrder()));
        if (req.approved() != null) item.setApproved(req.approved());
        itemRepository.save(item);

        recomputePaperTotalMarks(paper);
        return getPaperDetail(paperId);
    }

    @Transactional
    public QuestionPaperController.PaperDetail approveAllItems(UUID paperId, boolean approved) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        List<QuestionPaperItem> items = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paperId);
        for (QuestionPaperItem item : items) {
            item.setApproved(approved);
        }
        itemRepository.saveAll(items);
        recomputePaperTotalMarks(paper);
        return getPaperDetail(paperId);
    }

    @Transactional
    public QuestionPaperController.PaperDetail deleteItem(UUID paperId, UUID itemId) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        QuestionPaperItem item = itemRepository.findById(itemId)
                .filter(it -> it.getPaperId().equals(paperId))
                .orElseThrow(() -> new DomainNotFoundException("Question item not found"));
        itemRepository.delete(item);
        recomputePaperTotalMarks(paper);
        return getPaperDetail(paperId);
    }

    @Transactional
    public QuestionPaperController.SubmissionDetail submitQuiz(UUID paperId, QuestionPaperController.SubmitQuizRequest req) {
        UUID tenantId = TenantContext.requireTenantId();
        TenantContext.ActorPrincipal actor = TenantContext.currentActorOrNull();
        if (actor == null) {
            throw new AccessDeniedException("Authentication required");
        }
        StudentEnrollment enrollment = enrollmentRepository.findByStudentUserId(actor.userId())
                .orElseThrow(() -> new AccessDeniedException("Only enrolled students can submit interactive quizzes"));

        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        if (!"PUBLISHED".equals(paper.getStatus()) || !paper.isQuizEnabled()) {
            throw new IllegalArgumentException("Interactive quiz is not currently open for this paper.");
        }
        if (!paper.getClassId().equals(enrollment.getClassId())) {
            throw new AccessDeniedException("You can only submit quizzes assigned to your class.");
        }
        if (submissionRepository.findByPaperIdAndEnrollmentId(paperId, enrollment.getId()).isPresent()) {
            throw new DomainConflictException("You have already submitted this quiz.");
        }

        List<QuestionPaperItem> items = itemRepository.findByPaperIdAndApprovedTrueOrderBySortOrderAscCreatedAtAsc(paperId);
        if (items.isEmpty()) {
            throw new IllegalArgumentException("This paper has no approved questions.");
        }

        Map<UUID, String> answersMap = req.answers() != null ? req.answers() : Map.of();
        int maxScore = items.stream().mapToInt(QuestionPaperItem::getMarks).sum();

        QuestionPaperSubmission sub = new QuestionPaperSubmission();
        sub.setTenantId(tenantId);
        sub.setPaperId(paperId);
        sub.setEnrollmentId(enrollment.getId());
        sub.setStudentUserId(actor.userId());
        sub.setMaxScore(maxScore);
        sub.setStatus("AUTO_GRADED");
        sub.setGradedAt(Instant.now());
        QuestionPaperSubmission savedSub = submissionRepository.save(sub);

        List<QuestionPaperItem> subjectiveItems = items.stream()
                .filter(it -> !OBJECTIVE_TYPES.contains(it.getQuestionType()))
                .toList();
        Map<UUID, AiEvalScore> aiEvaluations = evaluateSubjectiveWithAi(subjectiveItems, answersMap);

        BigDecimal totalScore = BigDecimal.ZERO;
        List<QuestionPaperSubmissionAnswer> savedAnswers = new ArrayList<>();
        for (QuestionPaperItem item : items) {
            String studentAns = answersMap.getOrDefault(item.getId(), "").trim();
            BigDecimal awarded = BigDecimal.ZERO;
            Boolean isCorrect = null;
            String feedback = null;

            if (OBJECTIVE_TYPES.contains(item.getQuestionType())) {
                boolean matched = !studentAns.isEmpty() && normalizeCompare(studentAns).equals(normalizeCompare(item.getAnswerKey()));
                isCorrect = matched;
                awarded = matched ? BigDecimal.valueOf(item.getMarks()) : BigDecimal.ZERO;
            } else if (studentAns.isEmpty()) {
                isCorrect = false;
                awarded = BigDecimal.ZERO;
            } else {
                AiEvalScore eval = aiEvaluations.get(item.getId());
                if (eval != null) {
                    awarded = eval.marksAwarded().max(BigDecimal.ZERO).min(BigDecimal.valueOf(item.getMarks()));
                    isCorrect = awarded.compareTo(BigDecimal.valueOf(item.getMarks()).multiply(BigDecimal.valueOf(0.5))) >= 0;
                    feedback = eval.feedback();
                } else {
                    feedback = "Pending teacher review";
                }
            }

            QuestionPaperSubmissionAnswer ans = new QuestionPaperSubmissionAnswer();
            ans.setTenantId(tenantId);
            ans.setSubmissionId(savedSub.getId());
            ans.setItemId(item.getId());
            ans.setStudentAnswer(studentAns);
            ans.setMarksAwarded(awarded.setScale(2, RoundingMode.HALF_UP));
            ans.setIsCorrect(isCorrect);
            ans.setTeacherFeedback(feedback);
            savedAnswers.add(answerRepository.save(ans));
            totalScore = totalScore.add(ans.getMarksAwarded());
        }

        savedSub.setTotalScore(totalScore.setScale(2, RoundingMode.HALF_UP));
        submissionRepository.save(savedSub);

        auditService.record("QUESTION_PAPER_QUIZ_SUBMITTED", "QUESTION_PAPER", paperId.toString(),
                "Student submitted quiz '" + paper.getTitle() + "' (" + savedSub.getTotalScore() + "/" + maxScore + ")");

        return toSubmissionDetail(savedSub, items, paper.isShowAnswersToStudents(), savedAnswers);
    }

    public List<QuestionPaperController.SubmissionDetail> listSubmissions(UUID paperId) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        List<QuestionPaperItem> items = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paper.getId());
        List<QuestionPaperSubmission> subs = submissionRepository.findByPaperIdOrderBySubmittedAtDesc(paper.getId());
        if (subs.isEmpty()) return List.of();

        Map<UUID, User> usersById = userRepository.findAllByOrderByFullNameAsc().stream()
                .collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));
        Map<UUID, StudentEnrollment> enrollmentsById = enrollmentRepository.findByClassIdOrderByRollNumberAsc(paper.getClassId())
                .stream().collect(Collectors.toMap(StudentEnrollment::getId, e -> e, (a, b) -> a));
        Map<UUID, List<QuestionPaperSubmissionAnswer>> answersBySub = answerRepository
                .findBySubmissionIdIn(subs.stream().map(QuestionPaperSubmission::getId).toList())
                .stream().collect(Collectors.groupingBy(QuestionPaperSubmissionAnswer::getSubmissionId));

        return subs.stream().map(s -> {
            User stu = usersById.get(s.getStudentUserId());
            StudentEnrollment en = enrollmentsById.get(s.getEnrollmentId());
            return toSubmissionDetail(
                    s,
                    items,
                    true,
                    answersBySub.getOrDefault(s.getId(), List.of()),
                    stu != null ? stu.getFullName() : "Student",
                    en != null ? en.getRollNumber() : ""
            );
        }).toList();
    }

    @Transactional
    public QuestionPaperController.SubmissionDetail gradeSubmission(
            UUID submissionId, QuestionPaperController.GradeSubmissionRequest req) {
        QuestionPaperSubmission sub = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new DomainNotFoundException("Quiz submission not found"));
        QuestionPaper paper = paperRepository.findById(sub.getPaperId())
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        List<QuestionPaperItem> items = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paper.getId());
        Map<UUID, QuestionPaperItem> itemMap = items.stream().collect(Collectors.toMap(QuestionPaperItem::getId, it -> it));

        List<QuestionPaperSubmissionAnswer> answers = answerRepository.findBySubmissionId(submissionId);
        Map<UUID, QuestionPaperController.AnswerGradeInput> gradeMap = req.grades() != null
                ? req.grades().stream().collect(Collectors.toMap(QuestionPaperController.AnswerGradeInput::itemId, g -> g, (a, b) -> b))
                : Map.of();

        BigDecimal totalScore = BigDecimal.ZERO;
        for (QuestionPaperSubmissionAnswer ans : answers) {
            QuestionPaperItem item = itemMap.get(ans.getItemId());
            int maxForItem = item != null ? item.getMarks() : 20;
            QuestionPaperController.AnswerGradeInput input = gradeMap.get(ans.getItemId());
            if (input != null) {
                BigDecimal awarded = input.marksAwarded() != null
                        ? input.marksAwarded().max(BigDecimal.ZERO).min(BigDecimal.valueOf(maxForItem))
                        : BigDecimal.ZERO;
                ans.setMarksAwarded(awarded.setScale(2, RoundingMode.HALF_UP));
                ans.setIsCorrect(awarded.compareTo(BigDecimal.ZERO) > 0);
                ans.setTeacherFeedback(input.teacherFeedback() != null && !input.teacherFeedback().isBlank()
                        ? input.teacherFeedback().trim() : null);
                answerRepository.save(ans);
            }
            totalScore = totalScore.add(ans.getMarksAwarded());
        }

        sub.setTotalScore(totalScore.setScale(2, RoundingMode.HALF_UP));
        sub.setStatus("REVIEWED");
        sub.setGradedAt(Instant.now());
        submissionRepository.save(sub);

        auditService.record("QUESTION_PAPER_GRADED", "QUESTION_PAPER", paper.getId().toString(),
                "Reviewed student submission (" + sub.getTotalScore() + "/" + sub.getMaxScore() + ")");

        User stu = userRepository.findById(sub.getStudentUserId()).orElse(null);
        StudentEnrollment en = enrollmentRepository.findById(sub.getEnrollmentId()).orElse(null);
        return toSubmissionDetail(
                sub, items, true, answers,
                stu != null ? stu.getFullName() : "Student",
                en != null ? en.getRollNumber() : ""
        );
    }

    private void recomputePaperTotalMarks(QuestionPaper paper) {
        List<QuestionPaperItem> all = itemRepository.findByPaperIdOrderBySortOrderAscCreatedAtAsc(paper.getId());
        int total = "PUBLISHED".equals(paper.getStatus())
                ? all.stream().filter(QuestionPaperItem::isApproved).mapToInt(QuestionPaperItem::getMarks).sum()
                : all.stream().mapToInt(QuestionPaperItem::getMarks).sum();
        paper.setTotalMarks(total);
        paperRepository.save(paper);
        syncRagIfPublished(paper);
    }

    private void syncRagIfPublished(QuestionPaper paper) {
        if ("PUBLISHED".equals(paper.getStatus())) {
            knowledgeChunkService.upsertSourceChunk(
                    paper.getTenantId(),
                    "QUESTION_PAPER",
                    paper.getId(),
                    paper.getClassId(),
                    paper.getTitle(),
                    "Published Practice Question Paper / Quiz (" + paper.getSubjectName() + "): "
                            + paper.getTitle() + " (" + paper.getTotalMarks() + " marks, "
                            + paper.getDurationMinutes() + " mins).");
        }
    }

    private QuestionPaper requireVisiblePaper(UUID paperId, TenantContext.ActorPrincipal actor, boolean isStaff) {
        QuestionPaper paper = paperRepository.findById(paperId)
                .orElseThrow(() -> new DomainNotFoundException("Question paper not found"));
        if (isStaff) {
            return paper;
        }
        if (!"PUBLISHED".equals(paper.getStatus())) {
            throw new DomainNotFoundException("Question paper not found");
        }
        List<SchoolClass> visible = resolveVisibleClasses(actor, classRepository.findAllByOrderByAcademicYearDescGradeNameAscSectionNameAsc());
        boolean allowed = visible.stream().anyMatch(c -> c.getId().equals(paper.getClassId()));
        if (!allowed) {
            throw new AccessDeniedException("You do not have access to this class question paper");
        }
        return paper;
    }

    private boolean isStaff(TenantContext.ActorPrincipal actor) {
        return actor != null && (actor.hasRole("SCHOOL_ADMIN") || actor.hasRole("PRINCIPAL") || actor.hasRole("TEACHER"));
    }

    private List<SchoolClass> resolveVisibleClasses(TenantContext.ActorPrincipal actor, List<SchoolClass> allClasses) {
        if (isStaff(actor)) return allClasses;
        if (actor == null) return List.of();
        Set<UUID> classIds;
        if (actor.hasRole("PARENT")) {
            classIds = enrollmentRepository.findByParentUserId(actor.userId()).stream()
                    .map(StudentEnrollment::getClassId).collect(Collectors.toSet());
        } else {
            classIds = enrollmentRepository.findByStudentUserId(actor.userId())
                    .map(StudentEnrollment::getClassId).map(Set::of).orElse(Set.of());
        }
        return allClasses.stream().filter(c -> classIds.contains(c.getId())).toList();
    }

    private List<UUID> resolveEnrollmentIds(TenantContext.ActorPrincipal actor) {
        if (actor.hasRole("PARENT")) {
            return enrollmentRepository.findByParentUserId(actor.userId()).stream().map(StudentEnrollment::getId).toList();
        }
        return enrollmentRepository.findByStudentUserId(actor.userId()).map(e -> List.of(e.getId())).orElse(List.of());
    }

    private QuestionPaperController.PaperItemDto toItemDto(QuestionPaperItem it, boolean exposeAnswers) {
        return new QuestionPaperController.PaperItemDto(
                it.getId(),
                it.getSortOrder(),
                it.getQuestionType(),
                it.getDifficulty(),
                it.getMarks(),
                it.getQuestionText(),
                readOptions(it.getOptionsJson()),
                exposeAnswers ? it.getAnswerKey() : null,
                exposeAnswers ? it.getExplanation() : null,
                it.isApproved()
        );
    }

    private QuestionPaperController.SubmissionDetail toSubmissionDetail(
            QuestionPaperSubmission sub, List<QuestionPaperItem> items, boolean exposeAnswers) {
        return toSubmissionDetail(sub, items, exposeAnswers, answerRepository.findBySubmissionId(sub.getId()), null, null);
    }

    private QuestionPaperController.SubmissionDetail toSubmissionDetail(
            QuestionPaperSubmission sub,
            List<QuestionPaperItem> items,
            boolean exposeAnswers,
            List<QuestionPaperSubmissionAnswer> answers) {
        return toSubmissionDetail(sub, items, exposeAnswers, answers, null, null);
    }

    private QuestionPaperController.SubmissionDetail toSubmissionDetail(
            QuestionPaperSubmission sub,
            List<QuestionPaperItem> items,
            boolean exposeAnswers,
            List<QuestionPaperSubmissionAnswer> answers,
            String studentName,
            String rollNumber) {
        Map<UUID, QuestionPaperItem> itemsById = items.stream().collect(Collectors.toMap(QuestionPaperItem::getId, i -> i));
        List<QuestionPaperController.SubmissionAnswerDto> answerDtos = answers.stream()
                .map(a -> {
                    QuestionPaperItem item = itemsById.get(a.getItemId());
                    return new QuestionPaperController.SubmissionAnswerDto(
                            a.getItemId(),
                            item != null ? item.getQuestionText() : "",
                            item != null ? item.getQuestionType() : "",
                            item != null ? item.getMarks() : 0,
                            a.getStudentAnswer(),
                            a.getMarksAwarded(),
                            a.getIsCorrect(),
                            a.getTeacherFeedback(),
                            exposeAnswers && item != null ? item.getAnswerKey() : null
                    );
                })
                .toList();
        return new QuestionPaperController.SubmissionDetail(
                sub.getId(),
                sub.getPaperId(),
                sub.getEnrollmentId(),
                studentName,
                rollNumber,
                sub.getTotalScore(),
                sub.getMaxScore(),
                sub.getStatus(),
                sub.getSubmittedAt(),
                sub.getGradedAt(),
                answerDtos
        );
    }

    private Map<UUID, AiEvalScore> evaluateSubjectiveWithAi(List<QuestionPaperItem> items, Map<UUID, String> answersMap) {
        if (items.isEmpty() || !geminiClient.isConfigured()) {
            return Map.of();
        }
        List<QuestionPaperItem> nonBlank = items.stream()
                .filter(it -> !answersMap.getOrDefault(it.getId(), "").isBlank())
                .toList();
        if (nonBlank.isEmpty()) {
            return Map.of();
        }
        try {
            StringBuilder prompt = new StringBuilder("Evaluate each student answer fairly against the model answer key:\n");
            for (QuestionPaperItem item : nonBlank) {
                prompt.append("\nITEM_ID: ").append(item.getId())
                        .append("\nMAX_MARKS: ").append(item.getMarks())
                        .append("\nQUESTION: ").append(item.getQuestionText())
                        .append("\nANSWER_KEY: ").append(item.getAnswerKey())
                        .append("\nSTUDENT_ANSWER: ").append(answersMap.getOrDefault(item.getId(), ""))
                        .append("\n---");
            }
            Map<String, Object> schema = Map.of(
                    "type", "OBJECT",
                    "properties", Map.of(
                            "evaluations", Map.of(
                                    "type", "ARRAY",
                                    "items", Map.of(
                                            "type", "OBJECT",
                                            "properties", Map.of(
                                                    "itemId", Map.of("type", "STRING"),
                                                    "marksAwarded", Map.of("type", "NUMBER"),
                                                    "feedback", Map.of("type", "STRING")
                                            ),
                                            "required", List.of("itemId", "marksAwarded", "feedback")
                                    )
                            )
                    ),
                    "required", List.of("evaluations")
            );
            String json = geminiClient.generateJsonWithParts(
                    "You are a fair school examiner. Score student answers from 0 up to MAX_MARKS (half-marks allowed) with a 1-sentence constructive feedback.",
                    List.of(Map.of("text", prompt.toString())),
                    schema
            );
            EvalWrapper wrapper = objectMapper.readValue(cleanJsonBlock(json), EvalWrapper.class);
            Map<UUID, AiEvalScore> result = new HashMap<>();
            if (wrapper.evaluations() != null) {
                for (EvalRow row : wrapper.evaluations()) {
                    try {
                        UUID id = UUID.fromString(row.itemId().trim());
                        result.put(id, new AiEvalScore(BigDecimal.valueOf(row.marksAwarded()), "AI pre-check: " + row.feedback()));
                    } catch (Exception ignored) {
                        // Ignore malformed UUID row from AI
                    }
                }
            }
            return result;
        } catch (Exception ex) {
            log.debug("Subjective AI pre-check skipped: {}", ex.getMessage());
            return Map.of();
        }
    }

    private Map<String, Object> buildPaperSchema() {
        Map<String, Object> questionProps = new LinkedHashMap<>();
        questionProps.put("questionType", Map.of("type", "STRING"));
        questionProps.put("difficulty", Map.of("type", "STRING"));
        questionProps.put("marks", Map.of("type", "INTEGER"));
        questionProps.put("questionText", Map.of("type", "STRING"));
        questionProps.put("options", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")));
        questionProps.put("answerKey", Map.of("type", "STRING"));
        questionProps.put("explanation", Map.of("type", "STRING"));

        return Map.of(
                "type", "OBJECT",
                "properties", Map.of(
                        "title", Map.of("type", "STRING"),
                        "instructions", Map.of("type", "STRING"),
                        "questions", Map.of(
                                "type", "ARRAY",
                                "items", Map.of(
                                        "type", "OBJECT",
                                        "properties", questionProps,
                                        "required", List.of("questionType", "difficulty", "marks", "questionText", "options", "answerKey", "explanation")
                                )
                        )
                ),
                "required", List.of("title", "instructions", "questions")
        );
    }

    private GeneratedPaperPayload parseGeneratedPayload(String rawJson) {
        try {
            return objectMapper.readValue(cleanJsonBlock(rawJson), GeneratedPaperPayload.class);
        } catch (Exception ex) {
            log.warn("Failed to parse Gemini paper JSON: {}", ex.getMessage());
            throw new IllegalArgumentException("AI returned an unexpected format. Please retry generation.");
        }
    }

    private String cleanJsonBlock(String raw) {
        String trimmed = raw == null ? "{}" : raw.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) trimmed = trimmed.substring(firstNewline + 1);
            if (trimmed.endsWith("```")) trimmed = trimmed.substring(0, trimmed.length() - 3);
        }
        return trimmed.trim();
    }

    private List<String> readOptions(String optionsJson) {
        if (optionsJson == null || optionsJson.isBlank()) return List.of();
        try {
            return objectMapper.readValue(optionsJson, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String writeJson(Object obj) {
        return objectMapper.writeValueAsString(obj);
    }

    private List<String> parseRequestedTypes(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of("MCQ", "TRUE_FALSE", "SHORT_ANSWER");
        }
        List<String> valid = Arrays.stream(csv.split(","))
                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                .filter(VALID_TYPES::contains)
                .distinct()
                .toList();
        return valid.isEmpty() ? List.of("MCQ", "SHORT_ANSWER") : valid;
    }

    private String normalizeDifficultyPref(String diff) {
        if (diff == null || diff.isBlank() || "MIXED".equalsIgnoreCase(diff.trim())) {
            return "MIXED (balanced Easy, Medium, and Hard)";
        }
        String upper = diff.trim().toUpperCase(Locale.ROOT);
        return VALID_DIFFICULTIES.contains(upper) ? upper : "MEDIUM";
    }

    private String normalizeQuestionType(String raw) {
        if (raw == null) return "SHORT_ANSWER";
        String upper = raw.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        return VALID_TYPES.contains(upper) ? upper : "SHORT_ANSWER";
    }

    private String normalizeItemDifficulty(String raw) {
        if (raw == null) return "MEDIUM";
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        return VALID_DIFFICULTIES.contains(upper) ? upper : "MEDIUM";
    }

    private List<String> normalizeOptions(String qType, List<String> options) {
        if ("TRUE_FALSE".equals(qType)) {
            return List.of("True", "False");
        }
        if (!"MCQ".equals(qType)) {
            return List.of();
        }
        if (options == null) return List.of("Option A", "Option B", "Option C", "Option D");
        return options.stream().map(s -> s == null ? "" : s.trim()).filter(s -> !s.isEmpty()).toList();
    }

    private int defaultMarksFor(String qType) {
        return switch (qType) {
            case "MCQ", "TRUE_FALSE", "FILL_BLANK" -> 1;
            case "SHORT_ANSWER" -> 2;
            case "LONG_ANSWER" -> 5;
            default -> 1;
        };
    }

    private String normalizeCompare(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private String requireNonBlank(String val, String message) {
        if (val == null || val.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return val.trim();
    }

    private record GeneratedQuestion(
            String questionType,
            String difficulty,
            Integer marks,
            String questionText,
            List<String> options,
            String answerKey,
            String explanation
    ) {}

    private record GeneratedPaperPayload(
            String title,
            String instructions,
            List<GeneratedQuestion> questions
    ) {}

    private record EvalRow(String itemId, double marksAwarded, String feedback) {}
    private record EvalWrapper(List<EvalRow> evaluations) {}
    private record AiEvalScore(BigDecimal marksAwarded, String feedback) {}
}

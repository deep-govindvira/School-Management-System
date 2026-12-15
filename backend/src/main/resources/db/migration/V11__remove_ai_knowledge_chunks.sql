-- Remove RAG knowledge chunks table (AI Assistant now uses direct live role-scoped tools)

DROP TABLE IF EXISTS ai_knowledge_chunks CASCADE;

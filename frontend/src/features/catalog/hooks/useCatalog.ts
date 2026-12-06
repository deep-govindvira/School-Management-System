import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../../store/workspaceStore';
import { catalogService } from '../services/catalogService';
import type {
  CreateFeeTemplatePayload,
  CreateSubjectPayload,
  FeeTemplateSummary,
  SubjectSummary,
} from '../types';

export function useCatalog() {
  const { notify, notifyError } = useWorkspace();
  const [subjects, setSubjects] = useState<SubjectSummary[]>([]);
  const [feeTemplates, setFeeTemplates] = useState<FeeTemplateSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await catalogService.getOverview();
      setSubjects(data.subjects);
      setFeeTemplates(data.feeTemplates);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load().catch(notifyError);
  }, [load, notifyError]);

  const createSubject = async (payload: CreateSubjectPayload) => {
    const created = await catalogService.createSubject(payload);
    notify('success', `Added subject ${created.code} · ${created.name}`);
    await load();
  };

  const deleteSubject = async (id: string, name: string) => {
    await catalogService.deleteSubject(id);
    notify('success', `Removed subject ${name}`);
    await load();
  };

  const createFeeTemplate = async (payload: CreateFeeTemplatePayload) => {
    const created = await catalogService.createFeeTemplate(payload);
    notify('success', `Added fee head '${created.title}'`);
    await load();
  };

  const deleteFeeTemplate = async (id: string, title: string) => {
    await catalogService.deleteFeeTemplate(id);
    notify('success', `Removed fee head '${title}'`);
    await load();
  };

  return {
    subjects,
    feeTemplates,
    loading,
    createSubject,
    deleteSubject,
    createFeeTemplate,
    deleteFeeTemplate,
  };
}

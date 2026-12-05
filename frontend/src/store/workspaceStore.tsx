import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuthContext } from '../contexts/AuthContext';
import { academicService } from '../features/academic/services/academicService';
import type { AcademicYearDto, GradeLevelDto, SectionDto, TermDto } from '../features/academic/types';
import type { BannerMessage, BannerType } from '../types/common';
import { getErrorMessage } from '../utils/validators';

interface WorkspaceContextValue {
  years: AcademicYearDto[];
  terms: TermDto[];
  grades: GradeLevelDto[];
  sections: SectionDto[];
  selectedSectionId: string;
  setSelectedSectionId: (id: string) => void;
  banner: BannerMessage | null;
  notify: (type: BannerType, text: string) => void;
  notifyError: (err: unknown) => void;
  clearBanner: () => void;
  refreshCore: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { me, refreshMe } = useAuthContext();
  const [years, setYears] = useState<AcademicYearDto[]>([]);
  const [terms, setTerms] = useState<TermDto[]>([]);
  const [grades, setGrades] = useState<GradeLevelDto[]>([]);
  const [sections, setSections] = useState<SectionDto[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  const notify = useCallback((type: BannerType, text: string) => {
    setBanner({ type, text });
  }, []);

  const notifyError = useCallback((err: unknown) => {
    setBanner({ type: 'error', text: getErrorMessage(err) });
  }, []);

  const clearBanner = useCallback(() => setBanner(null), []);

  const loadAcademicMetadata = useCallback(async () => {
    const [yrs, tms, grds, secs] = await Promise.all([
      academicService.listAcademicYears(),
      academicService.listTerms(),
      academicService.listGrades(),
      academicService.listSections(),
    ]);
    setYears(yrs);
    setTerms(tms);
    setGrades(grds);
    setSections(secs);
    if (secs.length > 0) {
      setSelectedSectionId((prev) => prev || secs[0].id);
    }
  }, []);

  const refreshCore = useCallback(async () => {
    try {
      await refreshMe();
      await loadAcademicMetadata();
    } catch (err) {
      notifyError(err);
    }
  }, [refreshMe, loadAcademicMetadata, notifyError]);

  useEffect(() => {
    if (me) {
      void loadAcademicMetadata().catch(notifyError);
    } else {
      setYears([]);
      setTerms([]);
      setGrades([]);
      setSections([]);
      setSelectedSectionId('');
    }
  }, [me, loadAcademicMetadata, notifyError]);

  return (
    <WorkspaceContext.Provider
      value={{
        years,
        terms,
        grades,
        sections,
        selectedSectionId,
        setSelectedSectionId,
        banner,
        notify,
        notifyError,
        clearBanner,
        refreshCore,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

import { useWorkspace } from '../../../store/workspaceStore';
import { PrincipalApprovalsView } from '../components/PrincipalApprovalsView';

export function PrincipalApprovalsPage() {
  const { terms, refreshCore } = useWorkspace();
  return <PrincipalApprovalsView terms={terms} onRefreshCore={refreshCore} />;
}

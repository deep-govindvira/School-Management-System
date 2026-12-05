import {
  Bell,
  BookMarked,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import type { MeResponse } from '../../features/auth/types';
import type { AppTab } from '../../types/common';

interface SidebarProps {
  me: MeResponse;
  activeTab: AppTab;
  hasPerm: (perm: string) => boolean;
  onSelectTab: (tab: AppTab) => void;
  onLogout: () => void;
}

export function Sidebar({ me, activeTab, hasPerm, onSelectTab, onLogout }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <h2>{me.tenant.name}</h2>
        <small>Tenant: {me.tenant.slug} · {me.tenant.currency}</small>
      </div>

      <button className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => onSelectTab('dashboard')}>
        <LayoutDashboard size={17} /> Dashboard
      </button>
      {hasPerm('PLATFORM_ADMIN') && (
        <button className={`nav-btn ${activeTab === 'platform' ? 'active' : ''}`} onClick={() => onSelectTab('platform')}>
          <Building2 size={17} /> Platform Control
        </button>
      )}
      {hasPerm('SCHOOL_SETUP_MANAGE') && (
        <button className={`nav-btn ${activeTab === 'school_setup' ? 'active' : ''}`} onClick={() => onSelectTab('school_setup')}>
          <Settings size={17} /> School Setup
        </button>
      )}
      {(hasPerm('APPROVALS_MANAGE') || hasPerm('SCHOOL_REPORTS_READ')) && (
        <button className={`nav-btn ${activeTab === 'principal' ? 'active' : ''}`} onClick={() => onSelectTab('principal')}>
          <ClipboardCheck size={17} /> Approvals &amp; Reports
        </button>
      )}
      {hasPerm('STUDENT_READ') && (
        <button className={`nav-btn ${activeTab === 'directory' ? 'active' : ''}`} onClick={() => onSelectTab('directory')}>
          <Users size={17} /> Students &amp; Directory
        </button>
      )}
      {(hasPerm('TIMETABLE_READ') || hasPerm('HOMEWORK_READ')) && (
        <button className={`nav-btn ${activeTab === 'timetable' ? 'active' : ''}`} onClick={() => onSelectTab('timetable')}>
          <Clock size={17} /> Timetable &amp; Homework
        </button>
      )}
      {hasPerm('ATTENDANCE_READ') && (
        <button className={`nav-btn ${activeTab === 'attendance' ? 'active' : ''}`} onClick={() => onSelectTab('attendance')}>
          <CalendarCheck size={17} /> Attendance
        </button>
      )}
      {hasPerm('GRADEBOOK_READ') && (
        <button className={`nav-btn ${activeTab === 'gradebook' ? 'active' : ''}`} onClick={() => onSelectTab('gradebook')}>
          <BookOpen size={17} /> Marks &amp; Reports
        </button>
      )}
      {(hasPerm('BILLING_MANAGE') || hasPerm('BILLING_PAY') || hasPerm('FINANCIAL_REPORTS_READ')) && (
        <button className={`nav-btn ${activeTab === 'billing' ? 'active' : ''}`} onClick={() => onSelectTab('billing')}>
          <CreditCard size={17} /> Fees &amp; Finance
        </button>
      )}
      {hasPerm('LIBRARY_READ') && (
        <button className={`nav-btn ${activeTab === 'library' ? 'active' : ''}`} onClick={() => onSelectTab('library')}>
          <BookMarked size={17} /> Library
        </button>
      )}
      <button className={`nav-btn ${activeTab === 'comms' ? 'active' : ''}`} onClick={() => onSelectTab('comms')}>
        <Bell size={17} /> Comms &amp; Audit
      </button>

      <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid #1e293b' }}>
        <div style={{ fontSize: '0.82rem', marginBottom: 8 }}>
          <div style={{ fontWeight: 600 }}>{me.fullName}</div>
          <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{me.roles.join(', ')}</div>
        </div>
        <button className="nav-btn" onClick={onLogout}>
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    </aside>
  );
}

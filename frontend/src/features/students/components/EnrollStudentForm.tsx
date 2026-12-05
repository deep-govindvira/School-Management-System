import { useState, type FormEvent } from 'react';
import { GraduationCap } from 'lucide-react';
import { Button } from '../../../components/common/Button';
import { Card } from '../../../components/common/Card';
import { Input } from '../../../components/common/Input';
import type { SectionDto } from '../../academic/types';

interface EnrollStudentFormProps {
  sections: SectionDto[];
  selectedSectionId: string;
  onChangeSection: (id: string) => void;
  onEnroll: (payload: {
    admissionNo: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    sectionId: string;
    guardianEmail: string;
    photoFile: File | null;
  }) => Promise<void>;
}

export function EnrollStudentForm({
  sections,
  selectedSectionId,
  onChangeSection,
  onEnroll,
}: EnrollStudentFormProps) {
  const [admissionNo, setAdmissionNo] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('2011-05-15');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onEnroll({
      admissionNo,
      firstName,
      lastName,
      dateOfBirth,
      sectionId: selectedSectionId,
      guardianEmail,
      photoFile,
    });
    setAdmissionNo('');
    setFirstName('');
    setLastName('');
    setGuardianEmail('');
    setPhotoFile(null);
  }

  return (
    <Card
      title={
        <>
          <GraduationCap size={18} style={{ verticalAlign: 'middle' }} /> Enroll New Student
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <Input
            placeholder="Admission No (e.g. GW-2026-099)"
            value={admissionNo}
            onChange={(e) => setAdmissionNo(e.target.value)}
            required
          />
          <Input placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          <Input placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} required />
          <select value={selectedSectionId} onChange={(e) => onChangeSection(e.target.value)}>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.gradeName} — {s.name}
              </option>
            ))}
          </select>
          <Input
            type="email"
            placeholder="Guardian Email (optional)"
            value={guardianEmail}
            onChange={(e) => setGuardianEmail(e.target.value)}
          />
          <input
            type="file"
            onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            title="Optional document upload"
          />
        </div>
        <Button variant="primary" type="submit">Enroll Student</Button>
      </form>
    </Card>
  );
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function parseCsvText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string | null | undefined): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface PrintableFeeReceipt {
  billNo: string;
  title: string;
  studentName: string;
  rollNumber: string;
  className: string;
  amountMinor: number;
  dueDate: string;
  paidAt: string | null;
  paymentRef: string | null;
}

export function printFeeReceipt(bill: PrintableFeeReceipt, schoolName: string): void {
  const inr = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(bill.amountMinor / 100);

  const paidDate = bill.paidAt ? new Date(bill.paidAt).toLocaleString('en-IN') : 'Paid';
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Fee Receipt - ${escapeHtml(bill.billNo)}</title></head>
<body>
  <h2>${escapeHtml(schoolName)}</h2>
  <p><strong>OFFICIAL FEE PAYMENT RECEIPT</strong></p>
  <hr />
  <table border="1" cellspacing="0" cellpadding="8" width="100%">
    <tr><th align="left">Receipt / Bill #</th><td>${escapeHtml(bill.billNo)}</td></tr>
    <tr><th align="left">Student Name</th><td>${escapeHtml(bill.studentName)}</td></tr>
    <tr><th align="left">Class &amp; Roll #</th><td>${escapeHtml(bill.className)} (${escapeHtml(bill.rollNumber)})</td></tr>
    <tr><th align="left">Fee Description</th><td>${escapeHtml(bill.title)}</td></tr>
    <tr><th align="left">Due Date</th><td>${escapeHtml(bill.dueDate)}</td></tr>
    <tr><th align="left">Amount Paid</th><td><strong>${escapeHtml(inr)}</strong></td></tr>
    <tr><th align="left">Paid On</th><td>${escapeHtml(paidDate)}</td></tr>
    <tr><th align="left">Payment Reference</th><td>${escapeHtml(bill.paymentRef || 'Recorded by School')}</td></tr>
  </table>
  <p><small>Computer-generated fee receipt. Valid without physical signature.</small></p>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=720,height=640');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export interface PrintableReportSummary {
  studentName: string;
  rollNumber: string;
  className: string;
  examName: string;
  totalObtained: number;
  totalMax: number;
  overallPct: number;
  overallGrade: string;
}

export interface PrintableReportSubject {
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  pct: number;
  grade: string;
  remarks: string | null;
}

export function printReportCard(
  summary: PrintableReportSummary,
  subjects: PrintableReportSubject[],
  schoolName: string,
): void {
  const rowsHtml = subjects
    .map(
      (s) =>
        `<tr>
          <td>${escapeHtml(s.subjectName)}</td>
          <td align="right">${s.marksObtained}</td>
          <td align="right">${s.maxMarks}</td>
          <td align="right">${s.pct}%</td>
          <td align="center"><strong>${escapeHtml(s.grade)}</strong></td>
          <td>${escapeHtml(s.remarks || '—')}</td>
        </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Report Card - ${escapeHtml(summary.studentName)}</title></head>
<body>
  <h2>${escapeHtml(schoolName)}</h2>
  <p><strong>STUDENT PROGRESS REPORT CARD &middot; ${escapeHtml(summary.examName)}</strong></p>
  <hr />
  <p>
    <strong>Student:</strong> ${escapeHtml(summary.studentName)} &nbsp;|&nbsp;
    <strong>Roll #:</strong> ${escapeHtml(summary.rollNumber)} &nbsp;|&nbsp;
    <strong>Class:</strong> ${escapeHtml(summary.className)}
  </p>
  <table border="1" cellspacing="0" cellpadding="8" width="100%">
    <thead>
      <tr>
        <th align="left">Subject</th>
        <th align="right">Obtained</th>
        <th align="right">Max Marks</th>
        <th align="right">%</th>
        <th align="center">Grade</th>
        <th align="left">Remarks</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <th>Total / Overall</th>
        <th align="right">${summary.totalObtained}</th>
        <th align="right">${summary.totalMax}</th>
        <th align="right">${summary.overallPct}%</th>
        <th align="center">${escapeHtml(summary.overallGrade)}</th>
        <th></th>
      </tr>
    </tfoot>
  </table>
  <p><small>Generated on ${escapeHtml(new Date().toLocaleDateString('en-IN'))}.</small></p>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=820,height=680');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export interface PrintableTimetableSlot {
  dayOfWeek: string;
  periodNo: number;
  startTime: string;
  endTime: string;
  className: string;
  subjectName: string;
  teacherName: string | null;
  room: string | null;
}

export function printTimetable(
  title: string,
  slots: PrintableTimetableSlot[],
  schoolName: string,
  includeClassColumn = false,
): void {
  const rowsHtml = slots
    .map(
      (s) =>
        `<tr>
          <td>${escapeHtml(s.dayOfWeek)}</td>
          <td align="center">P${s.periodNo}</td>
          <td>${escapeHtml(s.startTime)} &ndash; ${escapeHtml(s.endTime)}</td>
          ${includeClassColumn ? `<td>${escapeHtml(s.className)}</td>` : ''}
          <td><strong>${escapeHtml(s.subjectName)}</strong></td>
          <td>${escapeHtml(s.teacherName || 'Unassigned')}</td>
          <td>${escapeHtml(s.room || '—')}</td>
        </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body>
  <h2>${escapeHtml(schoolName)}</h2>
  <p><strong>${escapeHtml(title)}</strong></p>
  <hr />
  <table border="1" cellspacing="0" cellpadding="8" width="100%">
    <thead>
      <tr>
        <th align="left">Day</th>
        <th align="center">Period</th>
        <th align="left">Timing</th>
        ${includeClassColumn ? '<th align="left">Class</th>' : ''}
        <th align="left">Subject</th>
        <th align="left">Teacher</th>
        <th align="left">Room</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p><small>Printed on ${escapeHtml(new Date().toLocaleDateString('en-IN'))}.</small></p>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=860,height=680');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export interface PrintableEnrollmentSlip {
  rollNumber: string;
  studentName: string;
  studentEmail: string;
  className: string;
  academicYear: string;
  classTeacherName: string | null;
  parentName: string | null;
  parentEmail: string | null;
}

export function printEnrollmentSlip(item: PrintableEnrollmentSlip, schoolName: string): void {
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Student ID Slip - ${escapeHtml(item.rollNumber)}</title></head>
<body>
  <h2>${escapeHtml(schoolName)}</h2>
  <p><strong>STUDENT ENROLLMENT &amp; IDENTITY SLIP (${escapeHtml(item.academicYear)})</strong></p>
  <hr />
  <table border="1" cellspacing="0" cellpadding="8" width="100%">
    <tr><th align="left">Roll Number</th><td><strong>${escapeHtml(item.rollNumber)}</strong></td></tr>
    <tr><th align="left">Student Name</th><td>${escapeHtml(item.studentName)}</td></tr>
    <tr><th align="left">Student Email</th><td>${escapeHtml(item.studentEmail)}</td></tr>
    <tr><th align="left">Class &amp; Section</th><td>${escapeHtml(item.className)}</td></tr>
    <tr><th align="left">Class Teacher</th><td>${escapeHtml(item.classTeacherName || 'Unassigned')}</td></tr>
    <tr><th align="left">Linked Parent / Guardian</th><td>${escapeHtml(item.parentName ? `${item.parentName} (${item.parentEmail || ''})` : 'Not Linked')}</td></tr>
  </table>
  <p><small>Computer-generated school enrollment card.</small></p>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=720,height=560');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

export interface PrintableQuestionPaperItem {
  sortOrder: number;
  questionType: string;
  marks: number;
  questionText: string;
  options: string[];
  answerKey: string | null;
  explanation: string | null;
  approved: boolean;
}

export interface PrintableQuestionPaper {
  title: string;
  subjectName: string;
  className: string;
  instructions: string | null;
  durationMinutes: number;
  totalMarks: number;
  items: PrintableQuestionPaperItem[];
}

export function printQuestionPaper(
  paper: PrintableQuestionPaper,
  includeAnswers: boolean,
  schoolName: string,
): void {
  const approvedItems = paper.items.filter((it) => it.approved);
  const itemsToPrint = approvedItems.length > 0 ? approvedItems : paper.items;

  const questionsHtml = itemsToPrint
    .map((item, idx) => {
      const optionsHtml =
        item.options && item.options.length > 0
          ? `<ol type="A">${item.options.map((opt) => `<li>${escapeHtml(opt)}</li>`).join('')}</ol>`
          : '';
      const answerHtml =
        includeAnswers && item.answerKey
          ? `<p><strong>Answer:</strong> ${escapeHtml(item.answerKey)}${
              item.explanation ? ` — <em>${escapeHtml(item.explanation)}</em>` : ''
            }</p>`
          : '';
      return `<li>
        <p><strong>Q${idx + 1}.</strong> [${escapeHtml(item.questionType.replace('_', ' '))}] <strong>(${item.marks} ${
        item.marks === 1 ? 'mark' : 'marks'
      })</strong><br/>${escapeHtml(item.questionText)}</p>
        ${optionsHtml}
        ${answerHtml}
      </li>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(paper.title)}${includeAnswers ? ' - Answer Key' : ''}</title></head>
<body>
  <h2>${escapeHtml(schoolName)}</h2>
  <h3>${escapeHtml(paper.title)}${includeAnswers ? ' (Teacher Answer Key &amp; Marking Scheme)' : ''}</h3>
  <table border="1" cellspacing="0" cellpadding="6" width="100%">
    <tr>
      <td><strong>Class:</strong> ${escapeHtml(paper.className)}</td>
      <td><strong>Subject:</strong> ${escapeHtml(paper.subjectName)}</td>
      <td><strong>Duration:</strong> ${paper.durationMinutes} mins</td>
      <td><strong>Max Marks:</strong> ${paper.totalMarks}</td>
    </tr>
  </table>
  ${paper.instructions ? `<p><strong>General Instructions:</strong> ${escapeHtml(paper.instructions)}</p>` : ''}
  <hr />
  <ol>${questionsHtml}</ol>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=820,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

import type { ReactNode } from 'react';

interface FormattedTextProps {
  text: string;
  className?: string;
}

function renderInline(input: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: `code`, **bold**, __bold__, *italic*, or [label](https://...)
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\n]+?\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(input.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="bg-body-secondary text-dark px-1 rounded">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key} className="fw-semibold">
          {renderInline(token.slice(2, -2), `${key}-b`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), `${key}-i`)}</em>);
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](');
      const label = token.slice(1, sep);
      const url = token.slice(sep + 2, -1);
      nodes.push(
        <a key={key} href={url} target="_blank" rel="noreferrer" className="link-primary">
          {label}
        </a>,
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    nodes.push(input.slice(lastIndex));
  }
  return nodes;
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.includes('|');
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  return /^\|(?:\s*:?-+:?\s*\|)+$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

export function FormattedText({ text, className = '' }: FormattedTextProps) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre key={`code-${i}`} className="bg-dark text-light rounded p-2 small mb-2 overflow-auto">
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Horizontal rule --- or ***
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-2" />);
      i++;
      continue;
    }

    // Markdown heading #, ##, ###, ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      const headingClass =
        level <= 2 ? 'fw-bold text-primary-emphasis mt-2 mb-1 fs-6' : 'fw-semibold text-dark mt-2 mb-1';
      blocks.push(
        <div key={`h-${i}`} className={headingClass}>
          {renderInline(content, `h-${i}`)}
        </div>,
      );
      i++;
      continue;
    }

    // Blockquote >
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote key={`bq-${i}`} className="border-start border-3 border-primary ps-2 text-muted my-2">
          {quoteLines.map((q, qi) => (
            <div key={`bq-${i}-${qi}`}>{renderInline(q, `bq-${i}-${qi}`)}</div>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Markdown table
    if (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headerCells = splitTableRow(line);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        bodyRows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="table-responsive my-2">
          <table className="table table-sm table-bordered table-striped mb-0 small bg-white">
            <thead className="table-light">
              <tr>
                {headerCells.map((cell, ci) => (
                  <th key={`th-${ci}`}>{renderInline(cell, `th-${i}-${ci}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={`tr-${ri}`}>
                  {headerCells.map((_, ci) => (
                    <td key={`td-${ri}-${ci}`}>{renderInline(row[ci] ?? '', `td-${i}-${ri}-${ci}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list (*, -, •)
    if (/^\s*([-*•])\s+/.test(line)) {
      const items: { text: string; indented: boolean }[] = [];
      while (i < lines.length && /^\s*([-*•])\s+/.test(lines[i])) {
        const indented = /^\s{2,}([-*•])\s+/.test(lines[i]);
        items.push({
          text: lines[i].replace(/^\s*([-*•])\s+/, ''),
          indented,
        });
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="mb-2 ps-3">
          {items.map((item, li) => (
            <li key={`uli-${li}`} className={item.indented ? 'ms-3 mb-1' : 'mb-1'}>
              {renderInline(item.text, `uli-${i}-${li}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list (1., 2., etc.)
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="mb-2 ps-3">
          {items.map((item, li) => (
            <li key={`oli-${li}`} className="mb-1">
              {renderInline(item, `oli-${i}-${li}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Standard paragraph (collect contiguous non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim()) &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*([-*•])\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !(isTableRow(lines[i]) && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p key={`p-${i}`} className="mb-2">
        {paraLines.map((pLine, pi) => (
          <span key={`pl-${pi}`}>
            {pi > 0 && <br />}
            {renderInline(pLine, `p-${i}-${pi}`)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className={className}>{blocks}</div>;
}

// free signals: https://194-242-56-10.sslip.io/m/gh
import { Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC, ReactNode } from 'react';

const MarkdownRoot = styled('div')(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(1),
  minWidth: 0,
}));

const AnswerTitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontSize: '0.92rem',
  fontWeight: 750,
  lineHeight: 1.35,
}));

const MetadataText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.62rem',
  lineHeight: 1.4,
}));

const MarkdownText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontSize: '0.78rem',
  lineHeight: 1.6,
  overflowWrap: 'anywhere',
}));

const MarkdownList = styled('ul')(({ theme }) => ({
  margin: 0,
  paddingLeft: theme.spacing(2.2),
  '& li': {
    color: theme.palette.text.primary,
    fontSize: '0.78rem',
    lineHeight: 1.55,
    marginBottom: theme.spacing(0.45),
  },
}));

const MarkdownOrderedList = styled('ol')(({ theme }) => ({
  margin: 0,
  paddingLeft: theme.spacing(2.2),
  '& li': {
    color: theme.palette.text.primary,
    fontSize: '0.78rem',
    lineHeight: 1.55,
    marginBottom: theme.spacing(0.45),
  },
}));

const InlineCode = styled('code')(({ theme }) => ({
  backgroundColor: theme.palette.background.default,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 4,
  fontSize: '0.72rem',
  padding: theme.spacing(0.1, 0.35),
}));

const MarkdownLink = styled('a')(({ theme }) => ({
  color: theme.palette.secondary.main,
  textDecoration: 'none',
  '&:hover': {
    textDecoration: 'underline',
  },
}));

const Metrics = styled('div')(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.spacing(0.7),
}));

const MetricCard = styled('div', {
  shouldForwardProp: (property) => property !== 'tone',
})<{ readonly tone: MetricTone }>(({ theme, tone }) => {
  const borderColor =
    tone === 'highlight'
      ? theme.palette.secondary.main
      : tone === 'positive'
        ? theme.palette.success.main
        : tone === 'negative'
          ? theme.palette.error.main
          : theme.palette.divider;

  const backgroundColor =
    tone === 'highlight'
      ? `${theme.palette.secondary.main}0A`
      : tone === 'positive'
        ? `${theme.palette.success.main}08`
        : tone === 'negative'
          ? `${theme.palette.error.main}08`
          : theme.palette.background.default;

  return {
    backgroundColor,
    border: `1px solid ${borderColor}`,
    borderRadius: 7,
    padding: theme.spacing(0.95, 1.05),
  };
});

const MetricValue = styled(Typography, {
  shouldForwardProp: (property) => property !== 'tone',
})<{ readonly tone: MetricTone }>(({ theme, tone }) => ({
  color:
    tone === 'highlight'
      ? theme.palette.secondary.main
      : tone === 'positive'
        ? theme.palette.success.main
        : tone === 'negative'
          ? theme.palette.error.main
          : theme.palette.text.primary,
  flexShrink: 0,
  fontFeatureSettings: '"tnum"',
  fontSize: '0.88rem',
  fontWeight: 750,
  lineHeight: 1.2,
}));

const MetricHeader = styled('div')({
  alignItems: 'baseline',
  display: 'flex',
  gap: 10,
  justifyContent: 'space-between',
});

const MetricLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.6rem',
  fontWeight: 700,
  letterSpacing: '0.075em',
  lineHeight: 1.3,
  textTransform: 'uppercase',
}));

const MetricDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.7rem',
  lineHeight: 1.5,
  marginTop: theme.spacing(0.45),
}));

const ConclusionCard = styled('div')(({ theme }) => ({
  borderLeft: `2px solid ${theme.palette.secondary.main}`,
  marginTop: theme.spacing(0.25),
  padding: theme.spacing(0.3, 0, 0.3, 1),
}));

const ConclusionLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.58rem',
  fontWeight: 750,
  letterSpacing: '0.08em',
  marginBottom: theme.spacing(0.25),
  textTransform: 'uppercase',
}));

const ConclusionText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontSize: '0.76rem',
  lineHeight: 1.55,
}));

interface MetricRow {
  readonly label: string;
  readonly value: string;
  readonly description: string;
}

type MetricTone = 'highlight' | 'positive' | 'negative' | 'neutral';

const renderInline = (value: string): readonly ReactNode[] =>
  value
    .split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|https?:\/\/\S+)/g)
    .map((part, index) => {
      const key = `${index}:${part.slice(0, 16)}`;

      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }

      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }

      if (part.startsWith('`') && part.endsWith('`')) {
        return <InlineCode key={key}>{part.slice(1, -1)}</InlineCode>;
      }

      if (/^https?:\/\//.test(part)) {
        return (
          <MarkdownLink
            href={part}
            key={key}
            rel="noreferrer"
            target="_blank"
          >
            {part}
          </MarkdownLink>
        );
      }

      return part;
    });

const cleanCell = (value: string): string =>
  value
    .trim()
    .replace(/^\*\*/, '')
    .replace(/\*\*$/, '')
    .trim();

const parseTableCells = (line: string): readonly string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cleanCell);

const isSeparatorRow = (cells: readonly string[]): boolean =>
  cells.length > 0 &&
  cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));

const parseMetricTable = (
  lines: readonly string[],
): readonly MetricRow[] | null => {
  if (lines.length < 3) return null;

  const header = parseTableCells(lines[0] ?? '');
  const separator = parseTableCells(lines[1] ?? '');

  if (!isSeparatorRow(separator)) return null;

  const normalizedHeader = header.map((cell) => cell.toLowerCase());

  const metricIndex = normalizedHeader.findIndex(
    (cell) =>
      cell.includes('metric') ||
      cell.includes('measure') ||
      cell.includes('indicator'),
  );

  const valueIndex = normalizedHeader.findIndex(
    (cell) =>
      cell === 'value' ||
      cell.includes('score') ||
      cell.includes('result'),
  );

  if (metricIndex < 0 || valueIndex < 0) return null;

  const descriptionIndex = normalizedHeader.findIndex(
    (cell) =>
      cell.includes('meaning') ||
      cell.includes('survival') ||
      cell.includes('explanation') ||
      cell.includes('interpretation'),
  );

  const rows = lines
    .slice(2)
    .map(parseTableCells)
    .filter((cells) => cells.length >= 2)
    .map(
      (cells): MetricRow => ({
        label: cells[metricIndex] ?? '',
        value: cells[valueIndex] ?? '',
        description:
          descriptionIndex >= 0
            ? (cells[descriptionIndex] ?? '')
            : cells
              .filter(
                (_, index) =>
                  index !== metricIndex && index !== valueIndex,
              )
              .join(' '),
      }),
    )
    .filter((row) => row.label !== '' && row.value !== '');

  return rows.length === 0 ? null : rows;
};

const numericValue = (value: string): number | null => {
  const normalized = value
    .replace(/[%,$]/g, '')
    .replace(/\+/g, '')
    .trim();

  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : null;
};

const metricTone = (row: MetricRow): MetricTone => {
  const label = row.label.toLowerCase();
  const value = row.value.toLowerCase().trim();
  const numeric = numericValue(row.value);

  if (
    label.includes('fitness') ||
    label.includes('champion') ||
    label.includes('score')
  ) {
    return 'highlight';
  }

  if (label.includes('eligible')) {
    if (value === 'true' || value === 'yes') return 'positive';
    if (value === 'false' || value === 'no') return 'negative';
  }

  if (label.includes('profit factor') && numeric !== null) {
    return numeric >= 1 ? 'positive' : 'negative';
  }

  if (
    (label.includes('total return') ||
      label.includes('expectancy') ||
      label.includes('pnl') ||
      label.includes('net profit')) &&
    numeric !== null
  ) {
    if (numeric > 0) return 'positive';
    if (numeric < 0) return 'negative';
  }

  return 'neutral';
};

const renderMetricRows = (
  rows: readonly MetricRow[],
  key: string,
): ReactNode => (
  <Metrics key={key}>
    {rows.map((row, index) => {
      const tone = metricTone(row);

      return (
        <MetricCard
          key={`${row.label}:${index}`}
          tone={tone}
        >
          <MetricHeader>
            <MetricLabel>{row.label}</MetricLabel>
            <MetricValue tone={tone}>
              {row.value}
            </MetricValue>
          </MetricHeader>

          {row.description !== '' ? (
            <MetricDescription>
              {renderInline(row.description)}
            </MetricDescription>
          ) : null}
        </MetricCard>
      );
    })}
  </Metrics>
);

const isConclusion = (line: string): boolean =>
  /^(bottom line|conclusion|verdict)\s*:?\s*/i.test(line.trim());

const conclusionContent = (line: string): string =>
  line.replace(/^(bottom line|conclusion|verdict)\s*:?\s*/i, '').trim();

export const GeneratedMarkdown: FC<{
  readonly content: string;
}> = ({ content }) => {
  const lines = content.split(/\r?\n/);
  const elements: ReactNode[] = [];

  const firstVisibleIndex = lines.findIndex(
    (line) => line.trim().length > 0,
  );

  let index = 0;

  while (index < lines.length) {
    const rawLine = lines[index] ?? '';
    const line = rawLine.trim();

    if (line === '') {
      index += 1;
      continue;
    }

    if (line.startsWith('|')) {
      const tableLines: string[] = [];

      while (
        index < lines.length &&
        (lines[index] ?? '').trim().startsWith('|')
        ) {
        tableLines.push((lines[index] ?? '').trim());
        index += 1;
      }

      const metricRows = parseMetricTable(tableLines);

      if (metricRows !== null) {
        elements.push(
          renderMetricRows(metricRows, `metrics-${index}`),
        );
      } else {
        tableLines.forEach((tableLine, tableIndex) => {
          elements.push(
            <MarkdownText key={`table-${index}-${tableIndex}`}>
              {renderInline(tableLine)}
            </MarkdownText>,
          );
        });
      }

      continue;
    }

    if (/^#{1,3}\s+/.test(line)) {
      elements.push(
        <AnswerTitle key={`heading-${index}`}>
          {renderInline(line.replace(/^#{1,3}\s+/, ''))}
        </AnswerTitle>,
      );
      index += 1;
      continue;
    }

    if (index === firstVisibleIndex) {
      elements.push(
        <AnswerTitle key={`title-${index}`}>
          {renderInline(line)}
        </AnswerTitle>,
      );
      index += 1;
      continue;
    }

    if (/^\(ID\b/i.test(line)) {
      elements.push(
        <MetadataText key={`meta-${index}`}>
          {renderInline(line)}
        </MetadataText>,
      );
      index += 1;
      continue;
    }

    if (isConclusion(line)) {
      const value = conclusionContent(line);

      elements.push(
        <ConclusionCard key={`conclusion-${index}`}>
          <ConclusionLabel>Bottom line</ConclusionLabel>
          {value !== '' ? (
            <ConclusionText>{renderInline(value)}</ConclusionText>
          ) : null}
        </ConclusionCard>,
      );

      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];

      while (
        index < lines.length &&
        /^[-*]\s+/.test((lines[index] ?? '').trim())
        ) {
        items.push(
          (lines[index] ?? '').trim().replace(/^[-*]\s+/, ''),
        );
        index += 1;
      }

      elements.push(
        <MarkdownList key={`ul-${index}`}>
          {items.map((item, itemIndex) => (
            <li key={`${itemIndex}:${item.slice(0, 12)}`}>
              {renderInline(item)}
            </li>
          ))}
        </MarkdownList>,
      );

      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];

      while (
        index < lines.length &&
        /^\d+\.\s+/.test((lines[index] ?? '').trim())
        ) {
        items.push(
          (lines[index] ?? '').trim().replace(/^\d+\.\s+/, ''),
        );
        index += 1;
      }

      elements.push(
        <MarkdownOrderedList key={`ol-${index}`}>
          {items.map((item, itemIndex) => (
            <li key={`${itemIndex}:${item.slice(0, 12)}`}>
              {renderInline(item)}
            </li>
          ))}
        </MarkdownOrderedList>,
      );

      continue;
    }

    elements.push(
      <MarkdownText key={`text-${index}`}>
        {renderInline(line)}
      </MarkdownText>,
    );

    index += 1;
  }

  return <MarkdownRoot>{elements}</MarkdownRoot>;
};
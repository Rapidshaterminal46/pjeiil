// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { isRecord } from '@/api/validation';
import type { JsonValue } from '@/api';

export interface ReportEvidenceItemView {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly sourceReference: string;
}

export interface ReportArtifactView {
  readonly reportType: string;
  readonly summary: string;
  readonly conclusion: string;
  readonly evidence: readonly ReportEvidenceItemView[];
  readonly limitations: readonly string[];
}

const readOptionalString = (record: Record<string, unknown>, key: string): string =>
  typeof record[key] === 'string' ? record[key] : '';

const readStringList = (record: Record<string, unknown>, key: string): readonly string[] => {
  const values = record[key];
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is string => typeof value === 'string');
};

const parseEvidenceItem = (value: unknown): ReportEvidenceItemView | null => {
  if (!isRecord(value)) return null;
  const key = value.key;
  const label = value.label;
  const evidenceValue = value.value;
  const sourceReference = value.sourceReference;
  if (
    typeof key !== 'string' ||
    typeof label !== 'string' ||
    typeof evidenceValue !== 'string' ||
    typeof sourceReference !== 'string'
  ) {
    return null;
  }
  return { key, label, value: evidenceValue, sourceReference };
};

const readEvidenceSection = (
  record: Record<string, unknown>,
  key: string,
): readonly ReportEvidenceItemView[] => {
  const values = record[key];
  if (!Array.isArray(values)) return [];
  return values.flatMap((value) => {
    const item = parseEvidenceItem(value);
    return item === null ? [] : [item];
  });
};

export const toReportArtifactView = (content: JsonValue): ReportArtifactView => {
  if (!isRecord(content)) {
    return {
      reportType: 'research report',
      summary: '',
      conclusion: '',
      evidence: [],
      limitations: [],
    };
  }
  return {
    reportType: readOptionalString(content, 'reportType').replaceAll('_', ' '),
    summary: readOptionalString(content, 'executiveSummary'),
    conclusion: readOptionalString(content, 'conclusion'),
    evidence: [
      ...readEvidenceSection(content, 'performance'),
      ...readEvidenceSection(content, 'validation'),
      ...readEvidenceSection(content, 'regimeRobustness'),
      ...readEvidenceSection(content, 'evolution'),
    ],
    limitations: readStringList(content, 'risksAndLimitations'),
  };
};

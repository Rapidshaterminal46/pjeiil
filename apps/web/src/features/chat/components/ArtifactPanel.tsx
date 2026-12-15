import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Button, Dialog, IconButton, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import type { FC } from 'react';
import { formatTimestamp } from '@/utils/formatters';
import type { ArtifactResponse } from '../api';
import { toReportArtifactView } from '../reportArtifact';
import { EvidenceSourceLink } from './EvidenceSourceLink';

interface ArtifactPanelProps {
  readonly artifacts: readonly ArtifactResponse[];
}

const ArtifactCard = styled(Button)(({ theme }) => ({
  alignItems: 'flex-start',
  backgroundColor: 'rgba(215,168,70,0.055)',
  border: '1px solid rgba(215,168,70,0.24)',
  color: theme.palette.text.primary,
  display: 'flex',
  justifyContent: 'flex-start',
  padding: theme.spacing(1.2),
  textAlign: 'left',
  width: '100%',
}));
const ArtifactMeta = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.64rem',
}));
const LatestLabel = styled('span')(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.6rem',
  fontWeight: 700,
  letterSpacing: '0.08em',
  marginLeft: theme.spacing(0.7),
  textTransform: 'uppercase',
}));
const ArtifactDialog = styled(Dialog)(({ theme }) => ({
  '& .MuiDialog-paper': {
    backgroundImage: 'none',
    border: `1px solid ${theme.palette.divider}`,
    maxWidth: 760,
    width: 'calc(100% - 32px)',
  },
}));
const DialogHeader = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  borderBottom: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(2.5),
}));
const DialogBody = styled(Stack)(({ theme }) => ({
  maxHeight: '72vh',
  overflowY: 'auto',
  padding: theme.spacing(2.5),
}));
const SectionLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.61rem',
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
}));
const ReportText = styled(Typography)({ fontSize: '0.82rem', lineHeight: 1.65 });
const EvidenceRow = styled(Box)(({ theme }) => ({
  borderBottom: `1px solid ${theme.palette.divider}`,
  display: 'grid',
  gap: theme.spacing(0.6),
  gridTemplateColumns: '1fr auto',
  paddingBlock: theme.spacing(1),
}));
const EvidenceValue = styled(Typography)({ fontSize: '0.9rem', fontWeight: 700 });

export const ArtifactPanel: FC<ArtifactPanelProps> = ({ artifacts }) => {
  const sortedArtifacts = useMemo(
    () => [...artifacts].sort((left, right) => right.version - left.version),
    [artifacts],
  );
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(null);
  const selectedArtifact = sortedArtifacts.find(({ id }) => id === selectedArtifactId) ?? null;
  const latestVersionByGroup = useMemo(() => {
    const versions = new Map<string, number>();
    sortedArtifacts.forEach((artifact) => {
      versions.set(
        artifact.artifactGroupId,
        Math.max(versions.get(artifact.artifactGroupId) ?? 0, artifact.version),
      );
    });
    return versions;
  }, [sortedArtifacts]);
  const report = selectedArtifact === null ? null : toReportArtifactView(selectedArtifact.content);

  if (sortedArtifacts.length === 0) return null;
  return (
    <>
      <Stack spacing={0.8}>
        <SectionLabel>Research Reports</SectionLabel>
        {sortedArtifacts.map((artifact) => {
          const isLatest = latestVersionByGroup.get(artifact.artifactGroupId) === artifact.version;
          return (
            <ArtifactCard
              aria-label={`View report ${artifact.title} version ${artifact.version}`}
              key={artifact.id}
              onClick={() => setSelectedArtifactId(artifact.id)}
            >
              <ArticleOutlinedIcon fontSize="small" />
              <Box>
                <Typography variant="body2">{artifact.title}</Typography>
                <ArtifactMeta>
                  v{artifact.version}
                  {isLatest ? <LatestLabel>Latest</LatestLabel> : null}
                </ArtifactMeta>
              </Box>
            </ArtifactCard>
          );
        })}
      </Stack>
      <ArtifactDialog
        aria-labelledby="artifact-detail-title"
        onClose={() => setSelectedArtifactId(null)}
        open={selectedArtifact !== null}
      >
        {selectedArtifact === null || report === null ? null : (
          <>
            <DialogHeader
              direction="row"
              justifyContent="space-between"
            >
              <div>
                <SectionLabel>
                  {report.reportType || selectedArtifact.type.replaceAll('_', ' ')}
                </SectionLabel>
                <Typography
                  id="artifact-detail-title"
                  variant="h2"
                >
                  {selectedArtifact.title}
                </Typography>
                <ArtifactMeta>
                  Version {selectedArtifact.version} · {formatTimestamp(selectedArtifact.createdAt)}
                </ArtifactMeta>
              </div>
              <IconButton
                aria-label="Close report"
                onClick={() => setSelectedArtifactId(null)}
              >
                <CloseRoundedIcon />
              </IconButton>
            </DialogHeader>
            <DialogBody spacing={2.5}>
              {report.summary.length === 0 ? null : (
                <div>
                  <SectionLabel>Summary</SectionLabel>
                  <ReportText>{report.summary}</ReportText>
                </div>
              )}
              {report.evidence.length === 0 ? null : (
                <div>
                  <SectionLabel>Deterministic Evidence</SectionLabel>
                  {report.evidence.map((evidence) => (
                    <EvidenceRow key={evidence.key}>
                      <div>
                        <ReportText>{evidence.label}</ReportText>
                        <EvidenceSourceLink sourceReference={evidence.sourceReference} />
                      </div>
                      <EvidenceValue>{evidence.value}</EvidenceValue>
                    </EvidenceRow>
                  ))}
                </div>
              )}
              {report.conclusion.length === 0 ? null : (
                <div>
                  <SectionLabel>Conclusion</SectionLabel>
                  <ReportText>{report.conclusion}</ReportText>
                </div>
              )}
              {report.limitations.length === 0 ? null : (
                <div>
                  <SectionLabel>Risks & Limitations</SectionLabel>
                  <Stack spacing={0.7}>
                    {report.limitations.map((limitation) => (
                      <ReportText key={limitation}>• {limitation}</ReportText>
                    ))}
                  </Stack>
                </div>
              )}
            </DialogBody>
          </>
        )}
      </ArtifactDialog>
    </>
  );
};

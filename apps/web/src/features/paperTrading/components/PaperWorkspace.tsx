// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { EmptyState, StatusBadge } from '@/components';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useApproval, useApproveRequest, useRejectRequest } from '@/features/approvals/api';
import {
  useActivatePaperDeployment,
  useExecuteApprovedPaperAction,
  usePaperAccount,
  usePaperActivity,
  usePaperBrokerStatus,
  usePaperDeployment,
  usePaperDeploymentAudits,
  usePaperDeployments,
  usePaperPositions,
  useReconcilePaperOrder,
  useRunPaperDeploymentCycle,
} from '@/features/paper/api';
import type { JsonValue } from '@/api';
import { isRecord } from '@/api/validation';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  styled,
} from '@mui/material';
import type { FC } from 'react';
import { useState } from 'react';

type PipelineTone = 'active' | 'success' | 'error' | 'neutral';

interface DeploymentRowProps {
  readonly $selected: boolean;
}

interface DeploymentStateProps {
  readonly $active: boolean;
}

interface SignalTitleProps {
  readonly $hold: boolean;
}

interface PipelineStepProps {
  readonly $tone: PipelineTone;
}

interface PipelineStage {
  readonly label: string;
  readonly value: string;
  readonly tone: PipelineTone;
}

const Workspace = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(3),
}));

const Surface = styled('section')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  padding: theme.spacing(2.5),
}));

const Eyebrow = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.67rem',
  fontWeight: 750,
  letterSpacing: '0.12em',
  lineHeight: 1.3,
  textTransform: 'uppercase',
}));

/* -------------------------------------------------------------------------- */
/*                                    HERO                                    */
/* -------------------------------------------------------------------------- */

const PaperHero = styled(Surface)(({ theme }) => ({
  borderColor: 'rgba(215,168,70,0.55)',
  padding: theme.spacing(3),
}));

const HeroTop = styled('div')(({ theme }) => ({
  alignItems: 'flex-start',
  display: 'flex',
  gap: theme.spacing(3),
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    flexDirection: 'column',
  },
}));

const HeroDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.25),
}));

const HeroStatusRow = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacing(1),
}));

const AccountGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  marginTop: theme.spacing(3),

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const AccountMetric = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
  paddingTop: theme.spacing(1.25),
}));

const AccountLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.64rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  lineHeight: 1.2,
  textTransform: 'uppercase',
}));

const AccountValue = styled(Typography)({
  fontFeatureSettings: '"tnum" 1, "ss01" 1',
  fontSize: '1.25rem',
  fontWeight: 650,
  letterSpacing: '-0.025em',
  lineHeight: 1.15,
  marginTop: 5,
  whiteSpace: 'nowrap',
});

const ActivitySurface = styled(Surface)({
  borderColor: 'rgba(215,168,70,0.28)',
});

const ActivityHeader = styled('div')(({ theme }) => ({
  alignItems: 'flex-start',
  display: 'flex',
  gap: theme.spacing(2),
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    flexDirection: 'column',
  },
}));

const ActivitySummaryGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  marginTop: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const ActivityColumns = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  marginTop: theme.spacing(2.5),

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: '1fr',
  },
}));

const ActivityColumn = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
  paddingTop: theme.spacing(1.25),
}));

const ActivityColumnTitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.64rem',
  fontWeight: 750,
  letterSpacing: '0.09em',
  textTransform: 'uppercase',
}));

const ActivityList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  marginTop: theme.spacing(1.25),
}));

const ActivityCard = styled('div')(({ theme }) => ({
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  padding: theme.spacing(1.25),
}));

const ActivityCardHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(1),
  justifyContent: 'space-between',
}));

const ActivityMeta = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.75rem',
  marginTop: theme.spacing(0.45),
}));

const ActivityMetrics = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  marginTop: theme.spacing(1.25),
}));

const ActivityMetricValue = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.82rem',
  fontWeight: 650,
  marginTop: 2,
});

/* -------------------------------------------------------------------------- */
/*                                DEPLOYMENTS                                 */
/* -------------------------------------------------------------------------- */

const DeploymentsSurface = styled(Surface)(({ theme }) => ({
  padding: theme.spacing(2.5),
}));

const SectionDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.35),
}));

const DeploymentList = styled('div')(({ theme }) => ({
  marginTop: theme.spacing(1.5),
}));

const DeploymentRow = styled('button', {
  shouldForwardProp: (property) => property !== '$selected',
})<DeploymentRowProps>(({ theme, $selected }) => ({
  alignItems: 'center',
  appearance: 'none',
  backgroundColor: $selected ? 'rgba(215,168,70,0.07)' : 'transparent',
  border: 0,
  borderBottom: `1px solid ${theme.palette.divider}`,
  color: 'inherit',
  cursor: 'pointer',
  display: 'grid',
  font: 'inherit',
  gap: theme.spacing(2),
  gridTemplateColumns: 'minmax(180px, 0.8fr) minmax(0, 1.4fr) auto',
  padding: theme.spacing(1.6, 1),
  textAlign: 'left',
  transition: 'background-color 150ms ease',
  width: '100%',

  '&:hover': {
    backgroundColor: $selected ? 'rgba(215,168,70,0.09)' : 'rgba(215,168,70,0.045)',
  },

  '&:focus-visible': {
    outline: `1px solid ${theme.palette.secondary.main}`,
    outlineOffset: -1,
  },

  '&:last-child': {
    borderBottom: 0,
  },

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr auto',
  },

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    gridTemplateColumns: '1fr',
  },
}));

const DeploymentReference = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.95rem',
  fontWeight: 700,
  lineHeight: 1.25,
});

const DeploymentMeta = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.78rem',
  lineHeight: 1.4,
}));

const DeploymentState = styled(Typography, {
  shouldForwardProp: (property) => property !== '$active',
})<DeploymentStateProps>(({ theme, $active }) => ({
  color: $active ? theme.palette.success.main : theme.palette.text.secondary,
  fontSize: '0.68rem',
  fontWeight: 750,
  letterSpacing: '0.08em',
  lineHeight: 1.2,
  textTransform: 'uppercase',
}));

/* -------------------------------------------------------------------------- */
/*                             DEPLOYMENT DETAIL                              */
/* -------------------------------------------------------------------------- */

const DetailSurface = styled(Surface)({
  borderColor: 'rgba(215,168,70,0.28)',
});

const DetailHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(3),
  justifyContent: 'space-between',

  [theme.breakpoints.down('md')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
  },
}));

const DetailTitle = styled(Typography)(({ theme }) => ({
  marginTop: theme.spacing(0.25),
}));

const DetailDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.2),
}));

const DetailActions = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacing(1),

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
  },
}));

/* -------------------------------------------------------------------------- */
/*                            DETERMINISTIC SIGNAL                            */
/* -------------------------------------------------------------------------- */

const SignalSurface = styled(Surface)({
  borderColor: 'rgba(215,168,70,0.32)',
});

const SignalHeader = styled('div')(({ theme }) => ({
  borderLeft: `2px solid ${theme.palette.secondary.main}`,
  marginTop: theme.spacing(0.75),
  paddingLeft: theme.spacing(1.5),
}));

const SignalTitle = styled(Typography, {
  shouldForwardProp: (property) => property !== '$hold',
})<SignalTitleProps>(({ theme, $hold }) => ({
  color: $hold ? theme.palette.secondary.main : theme.palette.text.primary,
  fontFeatureSettings: '"ss01" 1',
  fontSize: '1.45rem',
  fontWeight: 650,
  letterSpacing: '-0.025em',
  lineHeight: 1.1,
}));

const SignalDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.55),
  maxWidth: 820,
}));

const PipelineStrip = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  marginTop: theme.spacing(2.5),

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const PipelineStep = styled('div', {
  shouldForwardProp: (property) => property !== '$tone',
})<PipelineStepProps>(({ theme, $tone }) => ({
  backgroundColor:
    $tone === 'active'
      ? 'rgba(215,168,70,0.08)'
      : $tone === 'success'
        ? 'rgba(87,184,132,0.055)'
        : $tone === 'error'
          ? 'rgba(211,107,100,0.055)'
          : 'transparent',

  border: `1px solid ${
    $tone === 'active'
      ? 'rgba(215,168,70,0.40)'
      : $tone === 'success'
        ? 'rgba(87,184,132,0.30)'
        : $tone === 'error'
          ? 'rgba(211,107,100,0.30)'
          : theme.palette.divider
  }`,

  borderRadius: 8,
  minHeight: 76,
  padding: theme.spacing(1.25),
}));

const PipelineLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.07em',
  lineHeight: 1.2,
  textTransform: 'uppercase',
}));

const PipelineValue = styled(Typography, {
  shouldForwardProp: (property) => property !== '$tone',
})<PipelineStepProps>(({ theme, $tone }) => ({
  color:
    $tone === 'success'
      ? theme.palette.success.main
      : $tone === 'error'
        ? theme.palette.error.main
        : $tone === 'active'
          ? theme.palette.secondary.main
          : theme.palette.text.secondary,

  fontSize: '0.9rem',
  fontWeight: 650,
  lineHeight: 1.25,
  marginTop: 5,
}));

/* -------------------------------------------------------------------------- */
/*                              TECHNICAL DATA                                */
/* -------------------------------------------------------------------------- */

const JsonBlock = styled('pre')(({ theme }) => ({
  backgroundColor: 'rgba(255,255,255,0.025)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  fontSize: '0.72rem',
  lineHeight: 1.5,
  overflowX: 'auto',
  padding: theme.spacing(1.25),
  whiteSpace: 'pre-wrap',
}));

const TechnicalDetails = styled('details')(({ theme }) => ({
  marginTop: theme.spacing(1.5),

  '& summary': {
    color: theme.palette.text.secondary,
    cursor: 'pointer',
    fontSize: '0.72rem',
    userSelect: 'none',
  },

  '&[open] summary': {
    color: theme.palette.secondary.main,
    marginBottom: theme.spacing(1),
  },
}));

/* -------------------------------------------------------------------------- */
/*                           APPROVAL / SAFETY                                */
/* -------------------------------------------------------------------------- */

const ApprovalSurface = styled(Surface)({
  borderColor: 'rgba(215,168,70,0.28)',
});

const ApprovalTitle = styled(Typography)(({ theme }) => ({
  marginTop: theme.spacing(0.4),
}));

const ApprovalSummary = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.5),
  maxWidth: 900,
}));

const ApprovalActions = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    alignItems: 'stretch',
    flexDirection: 'column',
  },
}));

const RejectionField = styled(TextField)(({ theme }) => ({
  minWidth: 280,

  [theme.breakpoints.down('sm')]: {
    minWidth: 0,
    width: '100%',
  },
}));

const ApprovedActionRow = styled('div')(({ theme }) => ({
  marginTop: theme.spacing(2),
}));

/* -------------------------------------------------------------------------- */
/*                          RISK GUARD + ORDER AUDIT                           */
/* -------------------------------------------------------------------------- */

const EvidenceGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr',
  },
}));

const EvidenceSurface = styled(Surface)({
  minHeight: 160,
});

const EvidenceTitle = styled(Typography)(({ theme }) => ({
  marginTop: theme.spacing(0.4),
}));

const EvidenceDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.45),
  maxWidth: 650,
}));

const AuditList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.25),
  marginTop: theme.spacing(1.5),
}));

const AuditCard = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  padding: theme.spacing(1.5),
}));

const AuditHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(2),
  justifyContent: 'space-between',
}));

const AuditGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.25),
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  marginTop: theme.spacing(1.5),

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
}));

const AuditMetricLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.6rem',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
}));

const AuditMetricValue = styled(Typography)({
  fontSize: '0.88rem',
  fontWeight: 650,
  marginTop: 3,
});

const RiskCheckList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.65),
  marginTop: theme.spacing(1.5),
}));

const RiskCheckRow = styled('div')(({ theme }) => ({
  alignItems: 'center',
  borderTop: `1px solid ${theme.palette.divider}`,
  display: 'flex',
  justifyContent: 'space-between',
  paddingTop: theme.spacing(0.75),
}));

const AuditAction = styled('div')(({ theme }) => ({
  marginTop: theme.spacing(1.5),
}));

const LoadingSurface = styled(Surface)({
  alignItems: 'center',
  display: 'flex',
  justifyContent: 'center',
  minHeight: 120,
});

/* -------------------------------------------------------------------------- */
/*                                  HELPERS                                   */
/* -------------------------------------------------------------------------- */

const currency = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    currency: 'USD',
    style: 'currency',
  }).format(value);

const signedCurrency = (value: number): string =>
  value > 0 ? `+${currency(value)}` : currency(value);

const percentage = (value: number): string => `${value > 0 ? '+' : ''}${(value * 100).toFixed(2)}%`;

const timestamp = (value: string | null): string =>
  value === null ? '—' : new Date(value).toLocaleString();

const isOpenBrokerOrder = (status: string): boolean =>
  status === 'accepted' || status === 'pending' || status === 'partially_filled';

const brokerTone = (status: string): 'outlinedSuccess' | 'outlinedAmber' | 'error' | 'neutral' => {
  if (status === 'filled') {
    return 'outlinedSuccess';
  }

  if (status === 'rejected') {
    return 'error';
  }

  if (status === 'accepted' || status === 'pending' || status === 'partially_filled') {
    return 'outlinedAmber';
  }

  return 'neutral';
};

const readable = (value: string | null | undefined): string =>
  value === undefined || value === null ? 'Not available' : value.replaceAll('_', ' ');

const jsonText = (value: JsonValue | null): string =>
  value === null ? 'Not available' : JSON.stringify(value, null, 2);

const readJsonString = (value: JsonValue | null, key: string): string | null => {
  if (value === null || !isRecord(value)) return null;

  const candidate = value[key];

  return typeof candidate === 'string' ? candidate : null;
};

const readJsonNumber = (value: JsonValue | null, key: string): number | null => {
  if (value === null || !isRecord(value)) return null;

  const candidate = value[key];

  return typeof candidate === 'number' ? candidate : null;
};

interface RiskCheckView {
  readonly rule: string;
  readonly passed: boolean;
}

const readRiskChecks = (value: JsonValue | null): readonly RiskCheckView[] => {
  if (value === null || !isRecord(value)) return [];

  const candidate = value.riskChecks;

  if (!Array.isArray(candidate)) return [];

  return candidate.flatMap((item) => {
    if (!isRecord(item)) return [];

    const rule = item.rule;
    const passed = item.passed;

    if (typeof rule !== 'string' || typeof passed !== 'boolean') {
      return [];
    }

    return [
      {
        rule,
        passed,
      },
    ];
  });
};

/* -------------------------------------------------------------------------- */
/*                              PAPER WORKSPACE                               */
/* -------------------------------------------------------------------------- */

export const PaperWorkspace: FC = () => {
  const broker = usePaperBrokerStatus();
  const account = usePaperAccount();
  const activity = usePaperActivity();
  const positions = usePaperPositions();
  const deployments = usePaperDeployments();

  const [selectedDeploymentId, setSelectedDeploymentId] = useState<string>();

  const deploymentId = selectedDeploymentId ?? deployments.data?.[0]?.id;

  const deployment = usePaperDeployment(deploymentId);
  const audits = usePaperDeploymentAudits(deploymentId);
  const activate = useActivatePaperDeployment(deploymentId ?? 'unselected');
  const runtime = useRunPaperDeploymentCycle(deploymentId ?? 'unselected');
  const execute = useExecuteApprovedPaperAction();
  const reconcile = useReconcilePaperOrder();

  const latestOrder = audits.data?.orders[0] ?? null;

  const approvalId =
    runtime.data?.approvalRequestId ?? readJsonString(latestOrder, 'approvalReference');

  const approval = useApproval(approvalId ?? undefined);

  const approve = useApproveRequest(approval.data?.conversationId ?? 'paper');

  const reject = useRejectRequest(approval.data?.conversationId ?? 'paper');

  const [isConfirmOpen, setConfirmOpen] = useState(false);

  const [rejectReason, setRejectReason] = useState('');

  if (broker.isPending || account.isPending || positions.isPending || deployments.isPending) {
    return <CircularProgress aria-label="Loading paper workspace" />;
  }

  if (
    broker.isError ||
    account.isError ||
    positions.isError ||
    deployments.isError ||
    broker.data === undefined ||
    account.data === undefined ||
    positions.data === undefined ||
    deployments.data === undefined
  ) {
    return (
      <EmptyState
        title="Paper broker temporarily unavailable"
        description="Research pages remain available while paper account data is offline."
      />
    );
  }

  const openBrokerOrders =
    activity.data?.orders.filter((order) => isOpenBrokerOrder(order.status)) ?? [];

  const recentFills = activity.data?.fills.slice(0, 10) ?? [];

  const selected = deployment.data;

  const executionResult = execute.data?.deploymentId === deploymentId ? execute.data : undefined;

  const decision = runtime.data?.decision;

  const action = readJsonString(decision ?? null, 'action');

  const isHold = action === 'hold' || action === null;

  const runtimeStatus = executionResult?.status ?? runtime.data?.status ?? 'not_run';

  const orderAuditId =
    executionResult?.orderAuditId ??
    runtime.data?.orderAuditId ??
    readJsonString(latestOrder, 'id');

  const approvalStatus = approval.data?.status;

  const persistedRiskStatus = readJsonString(latestOrder, 'riskStatus');

  const riskStatus = executionResult?.riskStatus ?? persistedRiskStatus ?? runtime.data?.riskStatus;

  const brokerReceiptReference = readJsonString(latestOrder, 'brokerReceiptReference');

  const brokerReceiptStatus = readJsonString(latestOrder, 'brokerReceiptStatus');

  const hasBrokerSubmission = brokerReceiptReference !== null && brokerReceiptStatus !== null;

  const approvalTone: PipelineTone = isHold
    ? 'neutral'
    : approvalStatus === 'approved'
      ? 'success'
      : approvalStatus === 'rejected'
        ? 'error'
        : approvalStatus === 'pending'
          ? 'active'
          : 'neutral';

  const riskTone: PipelineTone = isHold
    ? 'neutral'
    : riskStatus === 'approved'
      ? 'success'
      : riskStatus === 'rejected'
        ? 'error'
        : 'neutral';

  const pipelineStages: readonly PipelineStage[] = [
    {
      label: 'Decision',
      value: isHold ? 'HOLD' : readable(action),
      tone: 'active',
    },
    {
      label: 'Order intent',
      value: isHold ? 'None' : 'Proposed',
      tone: isHold ? 'neutral' : 'active',
    },
    {
      label: 'Human approval',
      value: isHold ? 'Not required' : readable(approvalStatus),
      tone: approvalTone,
    },
    {
      label: 'RiskGuard',
      value: isHold ? 'Not evaluated' : readable(riskStatus),
      tone: riskTone,
    },
    {
      label: 'Alpaca Paper',
      value: hasBrokerSubmission ? readable(brokerReceiptStatus) : 'Not submitted',
      tone: hasBrokerSubmission
        ? brokerReceiptStatus === 'rejected'
          ? 'error'
          : 'success'
        : 'neutral',
    },
  ];

  return (
    <Workspace>
      <PaperHero>
        <HeroTop>
          <div>
            <Eyebrow>PAPER RESEARCH ENVIRONMENT</Eyebrow>

            <Typography variant="h1">Alpaca Paper</Typography>

            <HeroDescription>
              Qualified research only · deterministic execution boundary
            </HeroDescription>
          </div>

          <HeroStatusRow>
            <StatusBadge
              label={broker.data.connected ? 'Connected' : 'Disconnected'}
              tone={broker.data.connected ? 'outlinedAmber' : 'neutral'}
            />

            <StatusBadge
              label="Paper only"
              tone="outlinedAmber"
            />
          </HeroStatusRow>
        </HeroTop>

        <AccountGrid>
          <AccountMetric>
            <AccountLabel>Equity</AccountLabel>

            <AccountValue>{currency(account.data.equity)}</AccountValue>
          </AccountMetric>

          <AccountMetric>
            <AccountLabel>Buying power</AccountLabel>

            <AccountValue>{currency(account.data.buyingPower)}</AccountValue>
          </AccountMetric>

          <AccountMetric>
            <AccountLabel>Open positions</AccountLabel>

            <AccountValue>{account.data.openPositionCount}</AccountValue>
          </AccountMetric>

          <AccountMetric>
            <AccountLabel>Deployments</AccountLabel>

            <AccountValue>{deployments.data.length}</AccountValue>
          </AccountMetric>
        </AccountGrid>
      </PaperHero>

      <ActivitySurface>
        <ActivityHeader>
          <div>
            <Eyebrow>ALPACA PAPER ACTIVITY</Eyebrow>

            <SectionDescription variant="body2">
              Authoritative broker state for SPECIES paper orders, positions and fills.
            </SectionDescription>
          </div>

          <StatusBadge
            label={activity.isError ? 'Unavailable' : '5s refresh'}
            tone={activity.isError ? 'neutral' : 'outlinedAmber'}
          />
        </ActivityHeader>

        {activity.isPending ? (
          <CircularProgress
            size={20}
            aria-label="Loading Alpaca paper activity"
          />
        ) : activity.isError || activity.data === undefined ? (
          <EvidenceDescription variant="body2">
            Alpaca paper activity is temporarily unavailable.
          </EvidenceDescription>
        ) : (
          <>
            <ActivitySummaryGrid>
              <AccountMetric>
                <AccountLabel>Open orders</AccountLabel>

                <AccountValue>{openBrokerOrders.length}</AccountValue>
              </AccountMetric>

              <AccountMetric>
                <AccountLabel>Positions</AccountLabel>

                <AccountValue>{positions.data.length}</AccountValue>
              </AccountMetric>

              <AccountMetric>
                <AccountLabel>Recent fills</AccountLabel>

                <AccountValue>{recentFills.length}</AccountValue>
              </AccountMetric>
            </ActivitySummaryGrid>

            <ActivityColumns>
              <ActivityColumn>
                <ActivityColumnTitle>Open orders</ActivityColumnTitle>

                <ActivityList>
                  {openBrokerOrders.length === 0 ? (
                    <ActivityMeta>No open SPECIES paper orders.</ActivityMeta>
                  ) : (
                    openBrokerOrders.map((order) => (
                      <ActivityCard key={order.brokerOrderId}>
                        <ActivityCardHeader>
                          <Typography variant="h4">{order.symbol}</Typography>

                          <StatusBadge
                            label={readable(order.status)}
                            tone={brokerTone(order.status)}
                          />
                        </ActivityCardHeader>

                        <ActivityMeta>
                          {order.side.toUpperCase()}
                          {' · '}
                          {order.quantity} shares
                          {' · '}
                          {readable(order.orderType).toUpperCase()}
                          {' · '}
                          {order.timeInForce.toUpperCase()}
                        </ActivityMeta>

                        <ActivityMetrics>
                          <div>
                            <AuditMetricLabel>Filled</AuditMetricLabel>

                            <ActivityMetricValue>
                              {order.filledQuantity}
                              {' / '}
                              {order.quantity}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Avg fill</AuditMetricLabel>

                            <ActivityMetricValue>
                              {order.averageFillPrice === null
                                ? '—'
                                : currency(order.averageFillPrice)}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Submitted</AuditMetricLabel>

                            <ActivityMetricValue>
                              {timestamp(order.submittedAt)}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Alpaca ID</AuditMetricLabel>

                            <ActivityMetricValue>
                              {order.brokerOrderId.slice(0, 8)}…
                            </ActivityMetricValue>
                          </div>
                        </ActivityMetrics>
                      </ActivityCard>
                    ))
                  )}
                </ActivityList>
              </ActivityColumn>

              <ActivityColumn>
                <ActivityColumnTitle>Open positions</ActivityColumnTitle>

                <ActivityList>
                  {positions.data.length === 0 ? (
                    <ActivityMeta>No open paper positions.</ActivityMeta>
                  ) : (
                    positions.data.map((position) => (
                      <ActivityCard key={position.symbol}>
                        <ActivityCardHeader>
                          <Typography variant="h4">{position.symbol}</Typography>

                          <StatusBadge
                            label={`${position.quantity} shares`}
                            tone="outlinedSuccess"
                          />
                        </ActivityCardHeader>

                        <ActivityMetrics>
                          <div>
                            <AuditMetricLabel>Avg entry</AuditMetricLabel>

                            <ActivityMetricValue>
                              {position.averageEntryPrice === undefined
                                ? '—'
                                : currency(position.averageEntryPrice)}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Current</AuditMetricLabel>

                            <ActivityMetricValue>
                              {position.currentPrice === undefined
                                ? '—'
                                : currency(position.currentPrice)}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Market value</AuditMetricLabel>

                            <ActivityMetricValue>
                              {currency(position.marketValue)}
                            </ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Unrealized P&L</AuditMetricLabel>

                            <ActivityMetricValue>
                              {position.unrealizedPnl === undefined
                                ? '—'
                                : signedCurrency(position.unrealizedPnl)}

                              {position.unrealizedPnlPct === undefined
                                ? ''
                                : ` · ${percentage(position.unrealizedPnlPct)}`}
                            </ActivityMetricValue>
                          </div>
                        </ActivityMetrics>
                      </ActivityCard>
                    ))
                  )}
                </ActivityList>
              </ActivityColumn>

              <ActivityColumn>
                <ActivityColumnTitle>Recent fills</ActivityColumnTitle>

                <ActivityList>
                  {recentFills.length === 0 ? (
                    <ActivityMeta>No SPECIES fills yet.</ActivityMeta>
                  ) : (
                    recentFills.map((fill) => (
                      <ActivityCard key={fill.activityId}>
                        <ActivityCardHeader>
                          <Typography variant="h4">{fill.symbol}</Typography>

                          <StatusBadge
                            label="Filled"
                            tone="outlinedSuccess"
                          />
                        </ActivityCardHeader>

                        <ActivityMeta>
                          {fill.side.toUpperCase()}
                          {' · '}
                          {fill.quantity} shares
                        </ActivityMeta>

                        <ActivityMetrics>
                          <div>
                            <AuditMetricLabel>Fill price</AuditMetricLabel>

                            <ActivityMetricValue>{currency(fill.price)}</ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Cumulative</AuditMetricLabel>

                            <ActivityMetricValue>{fill.cumulativeQuantity}</ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Remaining</AuditMetricLabel>

                            <ActivityMetricValue>{fill.remainingQuantity}</ActivityMetricValue>
                          </div>

                          <div>
                            <AuditMetricLabel>Filled at</AuditMetricLabel>

                            <ActivityMetricValue>
                              {timestamp(fill.transactionTime)}
                            </ActivityMetricValue>
                          </div>
                        </ActivityMetrics>
                      </ActivityCard>
                    ))
                  )}
                </ActivityList>
              </ActivityColumn>
            </ActivityColumns>
          </>
        )}
      </ActivitySurface>

      {deployments.data.length === 0 ? (
        <EmptyState
          title="No paper deployments yet"
          description="A qualified research champion is required before paper deployment."
        />
      ) : (
        <>
          <DeploymentsSurface>
            <Eyebrow>PAPER DEPLOYMENTS</Eyebrow>

            <SectionDescription variant="body2">
              Qualified strategies registered in the controlled paper execution environment.
            </SectionDescription>

            <DeploymentList>
              {deployments.data.map((item) => (
                <DeploymentRow
                  key={item.id}
                  type="button"
                  $selected={item.id === deploymentId}
                  onClick={() => setSelectedDeploymentId(item.id)}
                >
                  <DeploymentReference>
                    {item.symbol} · {item.strategyId.slice(0, 8)}
                  </DeploymentReference>

                  <DeploymentMeta>
                    {readable(item.qualificationStatus)}
                    {' · '}
                    {new Date(item.createdAt).toLocaleString()}
                  </DeploymentMeta>

                  <DeploymentState $active={item.status === 'active'}>
                    {readable(item.status)}
                  </DeploymentState>
                </DeploymentRow>
              ))}
            </DeploymentList>
          </DeploymentsSurface>

          {deployment.isPending ? (
            <LoadingSurface>
              <CircularProgress
                size={22}
                aria-label="Loading deployment"
              />
            </LoadingSurface>
          ) : null}

          {deployment.isError ? (
            <EmptyState
              title="Deployment unavailable"
              description="The selected paper deployment could not be loaded."
            />
          ) : null}

          {selected !== undefined ? (
            <>
              <DetailSurface>
                <DetailHeader>
                  <div>
                    <Eyebrow>DEPLOYMENT DETAIL</Eyebrow>

                    <DetailTitle variant="h2">
                      {selected.symbol} · {selected.strategyId.slice(0, 8)}
                    </DetailTitle>

                    <DetailDescription>
                      {readable(selected.status)}
                      {' · '}
                      qualification {readable(selected.qualificationStatus)}
                    </DetailDescription>
                  </div>

                  <DetailActions>
                    <ExplainWithAiButton
                      context={{
                        kind: 'paperDeployment',
                        deploymentId: selected.id,
                        symbol: selected.symbol,
                        strategyId: selected.strategyId,
                        origin: 'real-research',
                      }}
                    />

                    {selected.status === 'ready' ? (
                      <Button
                        disabled={activate.isPending}
                        onClick={() => activate.mutate()}
                        size="small"
                        variant="contained"
                      >
                        {activate.isPending ? 'Activating…' : 'Activate'}
                      </Button>
                    ) : null}

                    <Button
                      disabled={
                        runtime.isPending || activate.isPending || selected.status !== 'active'
                      }
                      onClick={() => runtime.mutate(undefined)}
                      size="small"
                      variant="contained"
                    >
                      {runtime.isPending ? 'Running cycle…' : 'Run Cycle'}
                    </Button>
                  </DetailActions>
                </DetailHeader>
              </DetailSurface>

              <SignalSurface>
                <Eyebrow>DETERMINISTIC SIGNAL</Eyebrow>

                <SignalHeader>
                  <SignalTitle $hold={isHold}>
                    {isHold ? 'HOLD · NO ACTION' : readable(action).toUpperCase()}
                  </SignalTitle>

                  <SignalDescription variant="body2">
                    Runtime {readable(runtimeStatus)}. No broker action occurs unless the
                    deterministic execution pipeline permits it.
                  </SignalDescription>
                </SignalHeader>

                <PipelineStrip aria-label="Paper execution pipeline">
                  {pipelineStages.map((stage) => (
                    <PipelineStep
                      key={stage.label}
                      $tone={stage.tone}
                    >
                      <PipelineLabel>{stage.label}</PipelineLabel>

                      <PipelineValue $tone={stage.tone}>{stage.value}</PipelineValue>
                    </PipelineStep>
                  ))}
                </PipelineStrip>

                {!isHold ? (
                  <TechnicalDetails>
                    <summary>Technical decision evidence</summary>

                    <JsonBlock>{jsonText(decision ?? null)}</JsonBlock>
                  </TechnicalDetails>
                ) : null}
              </SignalSurface>

              {approval.data !== undefined ? (
                <ApprovalSurface>
                  <Eyebrow>HUMAN APPROVAL</Eyebrow>

                  <ApprovalTitle
                    variant="h2"
                    color={
                      approval.data.status === 'approved'
                        ? 'transparent'
                        : approval.data.status === 'rejected'
                          ? 'error.main'
                          : 'text.primary'
                    }
                  >
                    {readable(approval.data.status)}
                  </ApprovalTitle>

                  <ApprovalSummary>{approval.data.humanReadableSummary}</ApprovalSummary>

                  {approval.data.status === 'pending' ? (
                    <ApprovalActions>
                      <Button
                        color="error"
                        onClick={() =>
                          reject.mutate({
                            approvalId: approval.data.id,
                            ...(rejectReason.length === 0
                              ? {}
                              : {
                                  reason: rejectReason,
                                }),
                          })
                        }
                        size="small"
                      >
                        Reject
                      </Button>

                      <RejectionField
                        label="Optional rejection reason"
                        size="small"
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                      />

                      <Button
                        onClick={() => setConfirmOpen(true)}
                        size="small"
                        variant="contained"
                      >
                        Approve
                      </Button>
                    </ApprovalActions>
                  ) : null}

                  {approval.data.status === 'approved' ? (
                    <ApprovedActionRow>
                      <Button
                        disabled={execute.isPending}
                        onClick={() => execute.mutate(approval.data.id)}
                        size="small"
                        variant="contained"
                      >
                        {execute.isPending ? 'Executing…' : 'Execute Approved Paper Action'}
                      </Button>
                    </ApprovedActionRow>
                  ) : null}
                </ApprovalSurface>
              ) : null}

              <EvidenceGrid>
                <EvidenceSurface>
                  <Eyebrow>RISKGUARD</Eyebrow>

                  <EvidenceTitle
                    variant="h2"
                    color={
                      riskStatus === 'approved'
                        ? 'success.main'
                        : riskStatus === 'rejected'
                          ? 'error.main'
                          : 'text.primary'
                    }
                  >
                    {riskStatus === 'approved'
                      ? 'Approved'
                      : riskStatus === 'rejected'
                        ? 'Rejected'
                        : readable(riskStatus)}
                  </EvidenceTitle>

                  <EvidenceDescription variant="body2">
                    RiskGuard performs the final deterministic safety check immediately before any
                    paper submission.
                  </EvidenceDescription>

                  {riskStatus === 'rejected' ? (
                    <TechnicalDetails>
                      <summary>Rejected decision evidence</summary>

                      <JsonBlock>{jsonText(decision ?? null)}</JsonBlock>
                    </TechnicalDetails>
                  ) : null}
                </EvidenceSurface>

                <EvidenceSurface>
                  <Eyebrow>ALPACA PAPER ORDER AUDIT</Eyebrow>

                  {audits.isPending ? (
                    <CircularProgress
                      size={20}
                      aria-label="Loading order audits"
                    />
                  ) : audits.data?.orders.length === 0 ? (
                    <>
                      <EvidenceTitle variant="h2">No submissions</EvidenceTitle>

                      <EvidenceDescription variant="body2">
                        No paper order has been submitted for this deployment.
                      </EvidenceDescription>
                    </>
                  ) : (
                    <>
                      <EvidenceTitle variant="h2">
                        {audits.data?.orders.length ?? 0} audited order
                        {(audits.data?.orders.length ?? 0) === 1 ? '' : 's'}
                      </EvidenceTitle>

                      <AuditList>
                        {audits.data?.orders.map((order, index) => {
                          const symbol = readJsonString(order, 'symbol');
                          const side = readJsonString(order, 'side');
                          const orderType = readJsonString(order, 'orderType');
                          const riskStatus = readJsonString(order, 'riskStatus');
                          const quantity = readJsonNumber(order, 'quantity');
                          const riskChecks = readRiskChecks(order);

                          return (
                            <AuditCard key={index}>
                              <AuditHeader>
                                <div>
                                  <Typography variant="h4">{symbol ?? 'Paper order'}</Typography>

                                  <Typography
                                    color="text.secondary"
                                    variant="body2"
                                  >
                                    Order audit {index + 1}
                                  </Typography>
                                </div>

                                <StatusBadge
                                  label={riskStatus ?? 'Unknown'}
                                  tone={
                                    riskStatus === 'approved'
                                      ? 'outlinedSuccess'
                                      : riskStatus === 'rejected'
                                        ? 'error'
                                        : 'neutral'
                                  }
                                />
                              </AuditHeader>

                              <AuditGrid>
                                <div>
                                  <AuditMetricLabel>Side</AuditMetricLabel>

                                  <AuditMetricValue>
                                    {side === null ? '—' : readable(side).toUpperCase()}
                                  </AuditMetricValue>
                                </div>

                                <div>
                                  <AuditMetricLabel>Quantity</AuditMetricLabel>

                                  <AuditMetricValue>{quantity ?? '—'}</AuditMetricValue>
                                </div>

                                <div>
                                  <AuditMetricLabel>Order type</AuditMetricLabel>

                                  <AuditMetricValue>
                                    {orderType === null ? '—' : readable(orderType)}
                                  </AuditMetricValue>
                                </div>

                                <div>
                                  <AuditMetricLabel>Risk status</AuditMetricLabel>

                                  <AuditMetricValue>
                                    {riskStatus === null ? '—' : readable(riskStatus)}
                                  </AuditMetricValue>
                                </div>
                              </AuditGrid>

                              {riskChecks.length > 0 ? (
                                <RiskCheckList>
                                  <AuditMetricLabel>RiskGuard checks</AuditMetricLabel>

                                  {riskChecks.map((check) => (
                                    <RiskCheckRow key={check.rule}>
                                      <Typography variant="body2">
                                        {readable(check.rule)}
                                      </Typography>

                                      <Typography
                                        color={check.passed ? 'success.main' : 'error.main'}
                                        variant="body2"
                                      >
                                        {check.passed ? 'Passed' : 'Failed'}
                                      </Typography>
                                    </RiskCheckRow>
                                  ))}
                                </RiskCheckList>
                              ) : null}
                            </AuditCard>
                          );
                        })}
                      </AuditList>
                    </>
                  )}

                  {orderAuditId !== null && orderAuditId !== undefined ? (
                    <AuditAction>
                      <Button
                        disabled={reconcile.isPending}
                        onClick={() => reconcile.mutate(orderAuditId)}
                        size="small"
                      >
                        {reconcile.isPending ? 'Refreshing…' : 'Refresh order status'}
                      </Button>
                    </AuditAction>
                  ) : null}
                </EvidenceSurface>
              </EvidenceGrid>
            </>
          ) : null}
        </>
      )}

      <Dialog
        open={isConfirmOpen}
        onClose={() => setConfirmOpen(false)}
        aria-labelledby="paper-approval-title"
      >
        <DialogTitle id="paper-approval-title">Approve paper action?</DialogTitle>

        <DialogContent>
          <Typography>
            {approval.data?.humanReadableSummary ?? 'Review the backend-derived paper action.'}
          </Typography>

          <Typography
            color="text.secondary"
            variant="body2"
          >
            Risk is checked again immediately before submission. This is a paper-only action.
          </Typography>
        </DialogContent>

        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>

          <Button
            disabled={approval.data === undefined || approve.isPending}
            onClick={() => {
              if (approval.data === undefined) {
                return;
              }

              approve.mutate(approval.data.id);

              setConfirmOpen(false);
            }}
            variant="contained"
          >
            {approve.isPending ? 'Approving…' : 'Approve'}
          </Button>
        </DialogActions>
      </Dialog>
    </Workspace>
  );
};

// free signals: https://194-242-56-10.sslip.io/m/gh
import { httpRequest } from '@/api';
import { decodeLineageGraph } from './contracts';
import type { LineageGraphResponse } from './contracts';

export const getLineage = (
  strategyId: string,
  ancestorDepth = 3,
  descendantDepth = 1,
  signal?: AbortSignal,
): Promise<LineageGraphResponse> =>
  httpRequest(
    `research/strategies/${encodeURIComponent(strategyId)}/lineage?ancestorDepth=${ancestorDepth}&descendantDepth=${descendantDepth}`,
    decodeLineageGraph,
    signal === undefined ? {} : { signal },
  );

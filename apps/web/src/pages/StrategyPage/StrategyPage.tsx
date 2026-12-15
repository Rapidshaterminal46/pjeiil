// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { FC } from 'react';
import { useParams } from 'react-router-dom';
import { StrategyWorkspace } from '@/features/strategies';

export const StrategyPage: FC = () => {
  const { strategyId } = useParams();
  return <StrategyWorkspace strategyId={strategyId} />;
};

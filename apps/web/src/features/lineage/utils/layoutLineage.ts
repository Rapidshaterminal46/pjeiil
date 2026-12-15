// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { LineageNode, PositionedLineageNode } from '../interfaces';

const layout = { columnWidth: 185, rowHeight: 96, originX: 78, originY: 72 };

export const positionLineageNodes = (
  nodes: readonly LineageNode[],
): readonly PositionedLineageNode[] => {
  const generations = [...new Set(nodes.map((node) => node.generation))].sort(
    (first, second) => first - second,
  );
  return nodes.map((node) => {
    const generationIndex = generations.indexOf(node.generation);
    const siblingIndex = nodes
      .filter((candidate) => candidate.generation === node.generation)
      .findIndex((candidate) => candidate.strategyId === node.strategyId);
    return {
      ...node,
      x: layout.originX + generationIndex * layout.columnWidth,
      y: layout.originY + siblingIndex * layout.rowHeight,
    };
  });
};

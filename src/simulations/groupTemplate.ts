import type { Edge, Node } from '../model'

/** Starter graph for a new custom formula group: two inputs, one add node, one output. */
export function defaultGroup(): { nodes: Node[]; edges: Edge[] } {
  return {
    nodes: [
      { id: 'a', kind: 'group-input' as const, op: 'input0', label: 'Input A', x: 20, y: 45 },
      { id: 'b', kind: 'group-input' as const, op: 'input1', label: 'Input B', x: 20, y: 185 },
      { id: 'sum', kind: 'formula' as const, op: 'add', label: 'A + B', x: 295, y: 95 },
      { id: 'out', kind: 'output' as const, op: 'display', label: 'Group output', x: 580, y: 110 },
    ],
    edges: [
      { from: 'a', to: 'sum', slot: 0 },
      { from: 'b', to: 'sum', slot: 1 },
      { from: 'sum', to: 'out', slot: 0 },
    ],
  }
}

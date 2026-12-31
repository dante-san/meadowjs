import type { TreeKind } from "../registry";
import { ashoka } from "./ashoka";
import { banana } from "./banana";
import { bush } from "./bush";
import { kadamba } from "./kadamba";
import { mango } from "./mango";
import { palm } from "./palm";

// Every kind of tree. A new one: make its file, then add it here.
export const TREES: Record<string, TreeKind> = { kadamba, palm, banana, mango, ashoka, bush };

// Which trees stand in the meadow, in turn, and how big. A kind that isn't in this list is mixed in
// by itself.
export const MIX: [kind: string, size: number][] = [
  ["kadamba", 0.95],
  ["palm", 1.0],
  ["banana", 1.0],
  ["mango", 1.15],
  ["palm", 1.15],
  ["bush", 1.0],
  ["ashoka", 0.95],
  ["banana", 0.9],
  ["palm", 0.9],
  ["kadamba", 0.75],
  ["mango", 0.85],
  ["palm", 1.2],
  ["banana", 1.1],
  ["bush", 0.8],
  ["palm", 1.05],
  ["kadamba", 1.15],
  ["ashoka", 1.1],
  ["banana", 0.85],
  ["palm", 0.95],
  ["mango", 1.3],
  ["bush", 1.2],
  ["palm", 1.1],
  ["kadamba", 0.85],
  ["banana", 1.0],
  ["palm", 1.0],
  ["ashoka", 0.8],
  ["mango", 1.0],
  ["banana", 1.05],
];

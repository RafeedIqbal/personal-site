import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boardFrom,
  conflict,
  feedback,
  flow,
  latin,
  paths,
  pipeGoal,
  switchLights,
  turnPipe,
  walk,
} from "./puzzles.ts";
test("local games offer solvable positions and count repeated symbols correctly", () => {
  const moves = [3, 6, 10, 7, 8, 11, 1];
  const board = boardFrom(moves);
  assert(board.some(Boolean));
  assert(moves.reduce((b, n) => switchLights(b, n), board).every((v) => !v));
  assert.deepEqual(feedback([1, 2, 2], [3, 1, 2]), { exact: 1, elsewhere: 1 });
  assert.deepEqual(feedback([2, 2, 2], [2, 1, 3]), { exact: 1, elsewhere: 0 });
  for (const maze of paths) {
    const seen = new Set([0]);
    for (const pos of seen) for (const n of [-1, 1, 7, -7]) seen.add(walk(pos, n, maze));
    assert(seen.has(48));
  }
  assert.equal(flow(pipeGoal).done, true);
  assert(!flow(pipeGoal.map((p) => turnPipe(p))).done);
  for (const p of pipeGoal) assert.equal(turnPipe(p, 4), p);
});
test("the four by four number puzzle has exactly one valid solution", () => {
  function count(grid: number[]): number {
    const i = grid.indexOf(0);
    if (i === -1) return 1;
    return [1, 2, 3, 4].reduce((s, v) => {
      const next = grid.slice();
      next[i] = v;
      return s + (conflict(next, i) ? 0 : count(next));
    }, 0);
  }
  assert.equal(count(latin), 1);
});

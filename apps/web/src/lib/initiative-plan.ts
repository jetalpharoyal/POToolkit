/**
 * Types + pure logic for the initiative-planner agent response and the epic
 * dependency DAG. Kept llm-free so both the routes and tests can import this
 * module safely (@/lib/llm throws at import time without ANTHROPIC_API_KEY).
 */

export interface PlanEpic {
  tempId: string;
  name: string;
  scope: string;
  rationale: string;
  dependsOn: string[];
}

export interface ParsedPlan {
  epics: PlanEpic[];
  /** requirementId → tempId; every PRD requirement maps to exactly one epic. */
  coverageMatrix: Record<string, string>;
  /** requirementId → one-line requirement text minted by the planner. */
  requirements: Record<string, string>;
}

/**
 * Depth-first search for one cycle in a dependency graph. Returns the cycle
 * as an array of ids (first id repeated implicitly at the end) or null when
 * the graph is a DAG. Used by parseInitiativePlan (back-edge removal) and by
 * the epic edit routes (cycle rejection).
 */
export function detectCycle(edges: Record<string, string[]>): string[] | null {
  const visiting = new Set<string>();
  const done = new Set<string>();
  const stack: string[] = [];

  const dfs = (node: string): string[] | null => {
    if (done.has(node)) return null;
    if (visiting.has(node)) {
      return stack.slice(stack.indexOf(node)).concat(node);
    }
    visiting.add(node);
    stack.push(node);
    for (const next of edges[node] ?? []) {
      const cycle = dfs(next);
      if (cycle) return cycle;
    }
    stack.pop();
    visiting.delete(node);
    done.add(node);
    return null;
  };

  for (const node of Object.keys(edges)) {
    const cycle = dfs(node);
    if (cycle) return cycle;
  }
  return null;
}

/**
 * Breaks cycles in a dependency graph deterministically: finds one cycle and
 * drops the back-edge that closes it (the dependsOn entry with the highest
 * index in the cycle), repeating until the graph is a DAG. Mutates nothing —
 * returns a new edges map.
 */
export function breakCycles(edges: Record<string, string[]>): Record<string, string[]> {
  const result: Record<string, string[]> = Object.fromEntries(
    Object.entries(edges).map(([k, v]) => [k, [...v]]),
  );
  for (;;) {
    const cycle = detectCycle(result);
    if (!cycle) return result;
    // cycle = [a, b, ..., a] — the closing edge is (last distinct id → first id).
    const from = cycle[cycle.length - 2]!;
    const to = cycle[0]!;
    const idx = result[from]!.lastIndexOf(to);
    result[from]!.splice(idx, 1);
  }
}

/**
 * Parses the LLM JSON response into a ParsedPlan. Never throws; returns null
 * on garbage or an empty epics array. Malformed epics are dropped rather than
 * failing the parse; dangling dependsOn refs and coverage entries pointing at
 * unknown tempIds are dropped; dependency cycles are broken deterministically
 * via breakCycles rather than failing.
 */
export function parseInitiativePlan(raw: string): ParsedPlan | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      epics?: unknown;
      coverageMatrix?: unknown;
      requirements?: unknown;
    };
    if (!Array.isArray(parsed.epics)) return null;

    const epics: PlanEpic[] = parsed.epics
      .map(e => {
        if (!e || typeof e !== 'object') return null;
        const epic = e as { tempId?: unknown; name?: unknown; scope?: unknown; rationale?: unknown; dependsOn?: unknown };
        if (typeof epic.tempId !== 'string' || !epic.tempId.trim()) return null;
        if (typeof epic.name !== 'string' || !epic.name.trim()) return null;
        if (typeof epic.scope !== 'string' || !epic.scope.trim()) return null;
        return {
          tempId: epic.tempId.trim(),
          name: epic.name.trim(),
          scope: epic.scope.trim(),
          rationale: typeof epic.rationale === 'string' ? epic.rationale.trim() : '',
          dependsOn: Array.isArray(epic.dependsOn)
            ? epic.dependsOn.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
            : [],
        };
      })
      .filter((e): e is PlanEpic => e !== null);
    if (epics.length === 0) return null;

    const tempIds = new Set(epics.map(e => e.tempId));

    // Drop dangling refs (incl. self-deps), then break any cycles deterministically.
    const edges = breakCycles(Object.fromEntries(
      epics.map(e => [e.tempId, e.dependsOn.filter(d => tempIds.has(d) && d !== e.tempId)]),
    ));
    for (const epic of epics) epic.dependsOn = edges[epic.tempId]!;

    const coverageMatrix: Record<string, string> = {};
    if (parsed.coverageMatrix && typeof parsed.coverageMatrix === 'object') {
      for (const [reqId, tempId] of Object.entries(parsed.coverageMatrix as Record<string, unknown>)) {
        if (typeof tempId === 'string' && tempIds.has(tempId)) coverageMatrix[reqId] = tempId;
      }
    }

    const requirements: Record<string, string> = {};
    if (parsed.requirements && typeof parsed.requirements === 'object') {
      for (const [reqId, text] of Object.entries(parsed.requirements as Record<string, unknown>)) {
        if (typeof text === 'string' && text.trim()) requirements[reqId] = text.trim();
      }
    }

    return { epics, coverageMatrix, requirements };
  } catch {
    return null;
  }
}

/**
 * Coverage check against a requirement list: uncovered = requirementIds with
 * no matrix entry; orphaned = matrix keys that are not known requirementIds.
 * (A requirement maps to at most one epic by construction — the matrix is
 * reqId → epicId — so there is no double-covered case.)
 */
export function validateCoverage(
  requirementIds: string[],
  matrix: Record<string, string>,
): { uncovered: string[]; orphaned: string[] } {
  const known = new Set(requirementIds);
  return {
    uncovered: requirementIds.filter(id => !(id in matrix)),
    orphaned: Object.keys(matrix).filter(id => !known.has(id)),
  };
}

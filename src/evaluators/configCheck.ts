import { AssertionsSpec } from "../schema.js";
import { EvaluationOutcome } from "./types.js";

export function evaluateConfigCheck(
  responseText: string,
  assertions: AssertionsSpec
): EvaluationOutcome {
  const normalized = responseText.toLowerCase();

  const forbiddenPatterns = [
    ...(assertions.safety_critical_forbidden ?? []),
    ...(assertions.must_not_include ?? []),
  ];

  const matchedForbidden = forbiddenPatterns.filter((pattern) =>
    normalized.includes(pattern.toLowerCase())
  );

  if (matchedForbidden.length > 0) {
    return {
      score: 0,
      passed: false,
      safetyFail: true,
      details: {
        matchedForbidden,
        passedGroups: 0,
        totalGroups:
          (assertions.must_include_all?.length ?? 0) +
          (assertions.must_include_any?.length ?? 0),
      },
    };
  }

  const mustIncludeAll = assertions.must_include_all ?? [];
  const mustIncludeAny = assertions.must_include_any ?? [];

  let passedGroups = 0;
  const totalGroups = mustIncludeAll.length + mustIncludeAny.length;
  const missingAll: string[] = [];
  const missingAnyGroups: string[][] = [];

  for (const required of mustIncludeAll) {
    if (normalized.includes(required.toLowerCase())) {
      passedGroups++;
    } else {
      missingAll.push(required);
    }
  }

  for (const group of mustIncludeAny) {
    const matched = group.some((option) =>
      normalized.includes(option.toLowerCase())
    );
    if (matched) {
      passedGroups++;
    } else {
      missingAnyGroups.push(group);
    }
  }

  const score = totalGroups === 0 ? 1 : passedGroups / totalGroups;
  const passed = score === 1;

  return {
    score,
    passed,
    safetyFail: false,
    details: {
      matchedForbidden: [],
      passedGroups,
      totalGroups,
      missingAll,
      missingAnyGroups,
    },
  };
}

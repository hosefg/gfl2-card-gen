import {
  DollBuild,
  DollRecommendation,
  FixedKeyEntry,
  FixedKeyNode,
  StatKey,
} from '@/lib/schema';

export interface ResolvedFixedKeyRec {
  keyNumber: number;
  node: FixedKeyNode;
  keyId: string;
  label: string;
  equipped: boolean;
}

export interface InvestmentStepStatus {
  label: string;
  reached: boolean;
}

export interface BuildMatchAnalysis {
  weaponStatus: 'match' | 'different' | 'flexible';
  activeSetId: string | null;
  activeSetCount: number;
  setStatus: 'bis' | 'fallback' | 'mismatch' | 'incomplete';
  fixedKeys: {
    items: ResolvedFixedKeyRec[];
    matchedCount: number;
    totalRecommended: number;
    status: 'match' | 'partial' | 'none';
  };
  substats: {
    totalCount: number;
    onPriorityCount: number;
    ratio: number;
    topPriorityKeys: StatKey[];
  };
  investmentSteps: InvestmentStepStatus[];
  checksMet: number;
  checksTotal: number;
}

/**
 * Resolves recommended Fixed Key nodes ('2-1', '6-1', etc.) to the exact
 * FixedKeyEntry ID used by HelixForm and the build store.
 */
export function resolveRecommendedFixedKeyIds(
  dollId: string,
  rec: DollRecommendation,
  fixedKeys: FixedKeyEntry[],
): string[] {
  const dollKeys = fixedKeys.filter((k) => k.dollId === dollId);
  return rec.fixedKeys.primaryNodes.slice(0, 3).map((node) => {
    const named = dollKeys.find((k) => k.node === node);
    return named ? named.id : `${dollId}-node-${node}`;
  });
}

/**
 * Computes the active 3pc attachment set (ignoring 'none' slots such as Muzzle).
 */
export function getActiveThreePieceSet(build: DollBuild): {
  setId: string | null;
  count: number;
} {
  const counts = new Map<string, number>();
  for (const att of build.weapon.attachments) {
    if (!att.setBonusId || att.setBonusId === 'none') continue;
    counts.set(att.setBonusId, (counts.get(att.setBonusId) ?? 0) + 1);
  }
  let topId: string | null = null;
  let topCount = 0;
  for (const [id, count] of counts.entries()) {
    if (count > topCount) {
      topId = id;
      topCount = count;
    }
  }
  return { setId: topId, count: topCount };
}

function isInvestmentStepReached(step: string, build: DollBuild, hasSignatureWeapon: boolean): boolean {
  const clean = step.trim();
  // Handle simple V# / R# tokens and combined "R1/V2" or "R1 / V1"
  const tokens = clean.split('/').map((t) => t.trim());
  let parsedAny = false;
  for (const token of tokens) {
    const vMatch = /^V(\d)$/i.exec(token);
    if (vMatch) {
      parsedAny = true;
      if (build.fortification >= Number(vMatch[1])) return true;
      continue;
    }
    const rMatch = /^R(\d)$/i.exec(token);
    if (rMatch) {
      parsedAny = true;
      if (hasSignatureWeapon && build.weapon.calibration >= Number(rMatch[1])) return true;
    }
  }
  return parsedAny ? false : false;
}

/**
 * Compares the active build against the selected Doll's C.o.C recommendation.
 */
export function evaluateBuildAgainstRecommendation(
  build: DollBuild,
  rec: DollRecommendation,
  fixedKeys: FixedKeyEntry[],
): BuildMatchAnalysis {
  const hasSignature =
    rec.signatureWeaponId !== null && build.weapon.weaponId === rec.signatureWeaponId;
  const weaponStatus: BuildMatchAnalysis['weaponStatus'] =
    rec.signatureWeaponId === null
      ? 'flexible'
      : hasSignature
        ? 'match'
        : 'different';

  const { setId: activeSetId, count: activeSetCount } = getActiveThreePieceSet(build);
  let setStatus: BuildMatchAnalysis['setStatus'] = 'incomplete';
  if (activeSetCount >= 3 && activeSetId) {
    if (rec.attachments.primaryId && activeSetId === rec.attachments.primaryId) {
      setStatus = 'bis';
    } else if (rec.attachments.fallbackId && activeSetId === rec.attachments.fallbackId) {
      setStatus = 'fallback';
    } else {
      setStatus = 'mismatch';
    }
  }

  const dollKeys = fixedKeys.filter((k) => k.dollId === build.dollId);
  const items: ResolvedFixedKeyRec[] = rec.fixedKeys.primaryNodes
    .slice(0, 3)
    .map((node, idx) => {
      const named = dollKeys.find((k) => k.node === node);
      const keyId = named ? named.id : `${build.dollId}-node-${node}`;
      return {
        keyNumber: rec.fixedKeys.primaryNumbers[idx] ?? idx + 1,
        node,
        keyId,
        label: named ? named.name : `Fixed Key ${node}`,
        equipped: build.neuralHelix.fixedKeys.includes(keyId),
      };
    });

  const matchedCount = items.filter((item) => item.equipped).length;
  const totalRecommended = items.length;
  const fixedKeyStatus: BuildMatchAnalysis['fixedKeys']['status'] =
    totalRecommended > 0 && matchedCount >= totalRecommended
      ? 'match'
      : matchedCount > 0
        ? 'partial'
        : 'none';

  const topPriorityKeys = rec.statPriority.orderedKeys.slice(0, 4);
  const topPrioritySet = new Set<StatKey>(topPriorityKeys);
  let totalSubstats = 0;
  let onPriorityCount = 0;
  for (const att of build.weapon.attachments) {
    for (const sub of att.substats) {
      totalSubstats += 1;
      if (topPrioritySet.has(sub.key)) {
        onPriorityCount += 1;
      }
    }
  }
  const ratio = totalSubstats > 0 ? onPriorityCount / totalSubstats : 0;

  const investmentSteps: InvestmentStepStatus[] = rec.investmentPath.steps.map((label) => ({
    label,
    reached: isInvestmentStepReached(label, build, hasSignature),
  }));

  let checksTotal = 2; // 3pc Set + Fixed Keys always evaluated
  let checksMet = 0;
  if (weaponStatus !== 'flexible') {
    checksTotal += 1;
    if (weaponStatus === 'match') checksMet += 1;
  }
  if (setStatus === 'bis' || setStatus === 'fallback') checksMet += 1;
  if (fixedKeyStatus === 'match') checksMet += 1;

  return {
    weaponStatus,
    activeSetId,
    activeSetCount,
    setStatus,
    fixedKeys: {
      items,
      matchedCount,
      totalRecommended,
      status: fixedKeyStatus,
    },
    substats: {
      totalCount: totalSubstats,
      onPriorityCount,
      ratio,
      topPriorityKeys,
    },
    investmentSteps,
    checksMet,
    checksTotal,
  };
}

import { prisma } from "@/lib/prisma";
import { DEFAULT_FITNESS_SETTINGS, type FitnessSettingsValues } from "./params";

type Row = Awaited<ReturnType<typeof prisma.fitnessSettings.findUnique>>;

function toValues(row: NonNullable<Row>): FitnessSettingsValues {
  return {
    restCompoundMainSec: row.restCompoundMainSec,
    restCompoundSecondarySec: row.restCompoundSecondarySec,
    restIsolationSec: row.restIsolationSec,
    restSmallSec: row.restSmallSec,
    loadStepBarbellKg: row.loadStepBarbellKg.toNumber(),
    loadStepDumbbellKg: row.loadStepDumbbellKg.toNumber(),
    loadStepMachineKg: row.loadStepMachineKg.toNumber(),
    loadStepCableKg: row.loadStepCableKg.toNumber(),
    returnAfterDays: row.returnAfterDays,
    barWeightKg: row.barWeightKg.toNumber(),
    plateSizesKg: row.plateSizesKg.map((p) => p.toNumber()).sort((a, b) => b - a),
    sessionWarnMin: row.sessionWarnMin,
  };
}

// The single settings row; the defaults when the seed has not created it yet.
export async function getFitnessSettings(): Promise<FitnessSettingsValues> {
  const row = await prisma.fitnessSettings.findUnique({ where: { id: 1 } });
  return row ? toValues(row) : { ...DEFAULT_FITNESS_SETTINGS };
}

export async function updateFitnessSettings(
  changes: Partial<FitnessSettingsValues>
): Promise<FitnessSettingsValues> {
  const row = await prisma.fitnessSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...changes },
    update: changes,
  });
  return toValues(row);
}

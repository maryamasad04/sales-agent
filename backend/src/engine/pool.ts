import Decimal from 'decimal.js';
import { CalculationError, CalculationErrorCode } from './errors';
import { PoolCalculationInput, PoolCalculationResult, PoolFormulaType } from './types';

/**
 * Calculates the monthly incentive pool amount.
 *
 * Traceability:
 * - Document 02 §5 (Incentive pool calculation, Supported patterns A/B/C)
 * - Document 02 §5.4 & §11 BR-022 (Cap, floor and negative pool protections)
 * - Document 02 §7 & §11 BR-017 (Rounding pool once to 2 decimals)
 * - Document 02 §11 BR-007, BR-008 (Pool basis required; no calculation without basis)
 * - Document 03 §8.1 & §8.2 (POOL_BASIS_NOT_CONFIGURED error code)
 */
export function calculateIncentivePool(input: PoolCalculationInput): PoolCalculationResult {
  if (!input) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Pool calculation input is required.'
    );
  }

  let rate: Decimal;
  try {
    rate = new Decimal(input.applicableRate);
  } catch {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Applicable rate format is invalid.'
    );
  }

  if (rate.isNaN() || rate.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Applicable rate cannot be negative or invalid.'
    );
  }

  let poolBasisType: string;
  let rawBase: Decimal | undefined;

  switch (input.formulaType) {
    case PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES: {
      poolBasisType = 'ELIGIBLE_SALES';
      if (input.eligibleSales !== undefined && input.eligibleSales !== null) {
        try {
          rawBase = new Decimal(input.eligibleSales);
        } catch {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            'Invalid eligible sales amount format.'
          );
        }
      }
      break;
    }
    case PoolFormulaType.PERCENTAGE_OF_FIXED_BUDGET: {
      poolBasisType = 'FIXED_BUDGET';
      if (input.fixedBudgetAmount !== undefined && input.fixedBudgetAmount !== null) {
        try {
          rawBase = new Decimal(input.fixedBudgetAmount);
        } catch {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            'Invalid fixed budget amount format.'
          );
        }
      }
      break;
    }
    case PoolFormulaType.CUSTOM_APPROVED_BASE: {
      poolBasisType = 'CUSTOM_BASE';
      if (input.customBaseAmount !== undefined && input.customBaseAmount !== null) {
        try {
          rawBase = new Decimal(input.customBaseAmount);
        } catch {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            'Invalid custom base amount format.'
          );
        }
      }
      break;
    }
    default: {
      throw new CalculationError(
        CalculationErrorCode.UNSUPPORTED_BUSINESS_RULE,
        `Unsupported pool formula type: ${input.formulaType}. Supported formulas are: ${Object.values(PoolFormulaType).join(', ')}.`
      );
    }
  }

  if (rawBase === undefined || rawBase === null || rawBase.isNaN()) {
    throw new CalculationError(
      CalculationErrorCode.POOL_BASIS_NOT_CONFIGURED,
      `Pool basis is not configured or missing for formula type ${input.formulaType}. Final pool calculation is blocked.`
    );
  }

  if (rawBase.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Pool basis amount cannot be negative.'
    );
  }

  let capDec: Decimal | undefined;
  if (input.capAmount !== undefined && input.capAmount !== null) {
    try {
      capDec = new Decimal(input.capAmount);
    } catch {
      throw new CalculationError(CalculationErrorCode.INVALID_INPUT, 'Invalid cap amount format.');
    }
    if (capDec.isNaN() || capDec.isNegative()) {
      throw new CalculationError(CalculationErrorCode.INVALID_INPUT, 'Cap amount cannot be negative or invalid.');
    }
  }

  let floorDec: Decimal | undefined;
  if (input.floorAmount !== undefined && input.floorAmount !== null) {
    try {
      floorDec = new Decimal(input.floorAmount);
    } catch {
      throw new CalculationError(CalculationErrorCode.INVALID_INPUT, 'Invalid floor amount format.');
    }
    if (floorDec.isNaN() || floorDec.isNegative()) {
      throw new CalculationError(CalculationErrorCode.INVALID_INPUT, 'Floor amount cannot be negative or invalid.');
    }
  }

  // Validate that cap is not strictly less than floor
  if (capDec && floorDec && capDec.lessThan(floorDec)) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      `Cap amount (${capDec.toFixed(2)}) cannot be less than floor amount (${floorDec.toFixed(2)}).`
    );
  }

  // Base calculation: pool = base * rate
  let unrounded = rawBase.times(rate);

  let isCapApplied = false;
  if (capDec && unrounded.greaterThan(capDec)) {
    unrounded = capDec;
    isCapApplied = true;
  }

  let isFloorApplied = false;
  if (floorDec && unrounded.lessThan(floorDec)) {
    unrounded = floorDec;
    isFloorApplied = true;
  }

  // BR-022 & Document 02 §5.4: Negative pools are never produced
  if (unrounded.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.NEGATIVE_POOL_PRODUCED,
      'Negative pool produced. Calculations must not result in a negative incentive pool.'
    );
  }

  // Round once on pool, half-up to 2 decimals (paise)
  const poolAmount = unrounded.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    formulaType: input.formulaType,
    poolBasisType,
    poolBasisAmount: rawBase,
    applicableRate: rate,
    poolUnrounded: unrounded,
    poolAmount,
    isCapApplied,
    isFloorApplied,
    capAmount: capDec,
    floorAmount: floorDec,
  };
}

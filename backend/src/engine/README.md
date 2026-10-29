# Pure Incentive Calculation Engine

The Calculation Engine is a pure, deterministic TypeScript module responsible for all financial computations within the **SALES AGENT** platform.

It adheres strictly to Document 03 §4.1:
> *"Calculation engine (rules, pool, allocation) is a pure, dependency-free module with no database or clock access, so it is fully unit-testable."*

---

## 1. Traceability Matrix

| Business Rule / Spec ID | Description | Source Document | Engine Function | Test Verification |
| :--- | :--- | :--- | :--- | :--- |
| **BR-004** | Achievement % = (Eligible Sales ÷ Target) × 100 | Doc 02 §3, §11 | `calculateAchievement` | `tests/engine/achievement.test.ts` (T01, T02, T03) |
| **BR-005** | Targets are configurable and never hard-coded | Doc 02 §3, §11 | `calculateAchievement` | `tests/engine/achievement.test.ts` |
| **BR-006** | Rates (e.g. 10%, 24%) are configurable and versioned | Doc 02 §4, §11 | `selectIncentiveRate` | `tests/engine/rate.test.ts` |
| **BR-007** | Rate applies to pool basis, not direct individual commission | Doc 02 §5, §11 | `calculateIncentivePool` | `tests/engine/pool.test.ts` |
| **BR-008** | No pool calculated without valid pool basis and rule | Doc 02 §5.1, §11 | `calculateIncentivePool` | `tests/engine/pool.test.ts` (T06) |
| **BR-009** | Allocation total must reconcile exactly to pool | Doc 02 §6, §11 | `calculateAllocation` | `tests/engine/allocation.test.ts` |
| **BR-014** | Exact decimal comparison; display rounding does not alter rate tier | Doc 02 §3, §4, §11 | `calculateAchievement`, `selectIncentiveRate` | `tests/engine/rate.test.ts` (T04, T18) |
| **BR-017** | Pool rounds once to 2 dp; allocation uses largest-remainder with agent_code tie-breaker | Doc 02 §7, §11 | `calculateAllocation` | `tests/engine/allocation.test.ts` (T10) |
| **BR-021** | Recalculation is logged/tracked; draft snapshots preserved | Doc 02 §11 | `calculatePeriodIncentive` | `tests/engine/orchestrator.test.ts` |
| **BR-022** | Cap and floor applied after formula; negative pools prohibited | Doc 02 §5.4, §11 | `calculateIncentivePool` | `tests/engine/pool.test.ts` (T21) |

---

## 2. Explicit Rules vs Implementation Decisions vs Open Business Decisions

### A. Approved Rules Explicitly Implemented:
1. **Achievement Formula**: Exact division $(S / T) \times 100$ and comparison semantics ($S \ge T$).
2. **Missing/Invalid Target**: Calculation blocked with `TARGET_NOT_CONFIGURED`.
3. **Threshold Boundary & Cliff**: Exact comparison at $99.9996\%$ vs $100.0000\%$, selecting 10% vs 24% illustrative rules respectively.
4. **Formula Patterns**: Pattern A (Fixed budget), Pattern B (Eligible sales), Pattern C (Custom base).
5. **Largest-Remainder Rounding**: Truncate to paise floor, sort by fractional remainder descending, break ties by ascending `agentCode`, distribute 1 paisa until reconciled.
6. **Reconciliation Guarantee**: Total allocated shares must exactly equal the approved rounded pool.
7. **Calculation Basis (Option A)**: For Pattern B, the applicable configured incentive percentage applies to the entire eligible sales amount ($\text{Pool} = \text{Total Eligible Sales} \times \text{Applicable Rate}$), not merely to incremental sales exceeding the target threshold.

### B. Implementation Decisions Needed to Realize Rules:
- **`Decimal.js` for Money**: All financial quantities use fixed-point decimal arithmetic. JavaScript IEEE 754 floats are prohibited.
- **Fail-Fast Error Catalog**: Structured `CalculationError` carrying specific error codes (`TARGET_NOT_CONFIGURED`, `POOL_BASIS_NOT_CONFIGURED`, `ALLOCATION_NOT_RECONCILED`, `INVALID_INPUT`, etc.).
- **String-Safe Typing**: Accept `string | number | Decimal` to prevent floating-point inaccuracy prior to entering the engine.

### C. Remaining Unresolved Business Decisions (Document 02 §12):
- **D1 (Qualifying Event / Value Basis)**: Net vs Gross is supported by caller passing the appropriate eligible amount.
- **D2 (Pool Base & Calculation Basis)**: Confirmed as Option A (percentage applied to entire eligible sales amount). The rule configuration supplies the formula type and applicable rates without hardcoded defaults.
- **D3 (Allocation Method)**: Sales Contribution vs Equal vs Weighted is passed explicitly; no default is assumed.
- **D6 (Cliff Mitigation)**: Supported via configurable `tierThresholdPct`; no unauthorized smoothing formulas are introduced.

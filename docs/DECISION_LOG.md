# SALES AGENT — Business Decision Log

This document records approved business decisions, preferred operating models, and pending accounting policies for the **SALES AGENT** platform.

All entries trace directly to the four authoritative v2.0 specification documents located in `D:\UP\amersphere\sales agent\`:
1. `SALES_AGENT_01_Project_Overview_Functional_Specification_v2 (2).docx`
2. `SALES_AGENT_02_Business_Logic_Commission_Rules_v2.docx`
3. `SALES_AGENT_03_Technical_Architecture_Database_Design_v2 (1).docx`
4. `SALES_AGENT_04_UI_UX_Implementation_Roadmap_v2.docx`

---

## Decision Summary Table

| ID | Title | Preferred / Approved Approach | Status | Source Traceability |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-001** | Value Basis for Qualifying Sales & Refunds | Net eligible sales (excluding indirect tax; deducting refunds using actual breakdown) | **Approved Proposed Approach** *(Subject to Client Accounting Policy)* | Doc 01 §2.1; Doc 02 §2.3, §2.4, §9.1, §12 (D1, D4); Doc 03 §10.2 |
| **DEC-002** | Incentive Pool Calculation Basis | Percentage of eligible sales (Pattern B) applied to entire eligible sales amount (Option A) | **Owner Confirmed Decision (Option A)** | Doc 02 §5.1, §11 (BR-007, BR-008), §12 (D2); Doc 03 §8.1, §10.2 |
| **DEC-003** | Agent Pool Allocation Distribution | Proportional to each eligible agent's qualifying sales contribution | **Project Owner's Chosen Approach** | Doc 02 §6.1, §7, §11 (BR-009, BR-017), §12 (D3) |

---

## DEC-001: Value Basis for Qualifying Sales & Refund Adjustments

### 1. Context & Business Rationale
The application must establish a fair, transparent revenue basis on which sales targets and incentive pools are evaluated. Sales agents should be rewarded for commercial value retained by the business, rather than pass-through statutory taxes or customer refunds.

### 2. Approved Approach
- **Net Eligible Sales**: Qualifying sales are measured on a net basis, excluding indirect taxes (e.g., GST) and accounting for applicable commercial discounts, customer refunds, product returns, credit notes, and chargebacks.
- **Refund Breakdown Integrity**: Any refund or reversal must reflect the actual eligible-value breakdown recorded for the original transaction. Never infer or estimate a tax breakdown without supporting transaction data or formal credit-note records.
- **Illustrative Example (Non-Binding)**:
  - Original gross transaction total: ₹10,000
  - Indirect tax component included: ₹1,500
  - Original eligible sales value: ₹8,500
  - Subsequent customer refund total: ₹2,000
  - Tax component of refund (confirmed by credit-note data): ₹300
  - Eligible sales component of refund: ₹1,700
  - Revised eligible sales value: ₹6,800

### 3. Status
**Approved by the Project Owner as the proposed operating approach**, subject to formal review and sign-off by the client's accounting/finance policy team.

### 4. Authoritative Document References
- `SALES_AGENT_02_Business_Logic_Commission_Rules_v2.docx`:
  - **Section 2.3 (Value basis)**: Identifies the choice between gross and net; explicitly recommends net of tax and refunds so agents are not compensated on revenue the business does not retain.
  - **Section 2.4 (Cancellations, refunds and chargebacks)**: Defines Policy A (*Exclude from eligible sales; adjust post-approval via non-destructive adjustment records*).
  - **Section 9.1 (Worked example: refund after approval)**: Illustrates the mathematical impact of a refund on eligible sales and team pool.
  - **Section 12 (Decisions deliberately left configurable)**: Decision **D1** (*Qualifying event and value basis: Paid activation; net of tax and refunds; Status: Open*) and Decision **D4** (*Refund / chargeback policy: Policy A; Status: Open*).
- `SALES_AGENT_01_Project_Overview_Functional_Specification_v2 (2).docx`:
  - **Section 2.1 (What counts and what does not)**: Distinguishes commercial qualifying purchases from storefront activity.
  - **Section 4.2 & Section 14**: Confirms tax calculation (TDS, GST) is segregated from commission computation.
- `SALES_AGENT_03_Technical_Architecture_Database_Design_v2 (1).docx`:
  - **Section 10.2 (Column definitions — financial core)**: Explicitly provisions distinct columns `gross_amount` (`numeric(14,2)`) and `eligible_amount` (`numeric(14,2)`) in table `sales_records`.

### 5. Remaining Unresolved Questions & Dependencies
- **Timing of Refund Recognition**: When refunds affect incentive calculations (e.g. immediate reduction if the period is open vs a separate adjustment record in the subsequent period if already approved or paid).
- **Sale Qualification Milestone**: Whether a qualifying sale requires payment capture, successful onboarding/activation, or passage of a mandatory refund hold-back window (Doc 02 §2.4 Policy C).
- **Chargeback Treatment**: Exact procedural handling and dispute grace periods for bank chargebacks.
- **Client Accounting Policy Specifics**: Any jurisdiction-specific credit note conventions or invoicing edge cases.

---

## DEC-002: Incentive Pool Calculation Formula Basis

### 1. Context & Business Rationale
Under the approved architecture, incentives are not individual per-transaction sales commissions. Instead, monthly sales activity funds a collective team incentive pool that is subsequently distributed to eligible team members. A critical policy decision was whether the applicable incentive percentage applies to the total eligible sales base once a target is reached (Option A), or solely to the incremental sales exceeding the target threshold (Option B).

### 2. Confirmed Business Decision: Option A (Entire Eligible Sales Amount)
- **Option A Confirmed**: When an agent's team achieves a qualifying sales target, the applicable configured incentive percentage is applied to the **entire eligible sales amount**, not only to the amount exceeding the target threshold:
  $$\text{Incentive Pool} = \text{Total Eligible Sales} \times \text{Applicable Incentive Percentage}$$
- **Illustrative Example**:
  For the applicable configured rate:
  - If eligible sales target achieved is ₹2,50,000 and the applicable configured incentive percentage is 20%:
    $$\text{Incentive Pool} = \text{₹2,50,000} \times 20\% = \text{₹50,000}$$
  - The percentage is applied to the entire eligible sales amount, not merely the surplus above ₹2,50,000 or another target threshold.
  - Additional illustrative benchmarks:
    - Sales target achieved ₹2,00,000 at 10% $\rightarrow$ Incentive pool ₹20,000
    - Sales target achieved ₹2,50,000 at 20% $\rightarrow$ Incentive pool ₹50,000
    - Sales target achieved ₹3,00,000 at 25% $\rightarrow$ Incentive pool ₹75,000
- **Configurable Parameters vs. Calculation Basis**:
  These figures are illustrative only and must not become hardcoded production targets, percentages, or defaults. The owner must be able to configure the actual target thresholds and corresponding incentive percentages dynamically. The confirmed decision (Option A) governs the mathematical calculation basis: multiplying the total eligible sales base by the applicable configured percentage.

### 3. Status
**Confirmed by the Project Owner as the agreed operating rule (Option A).**

### 4. Authoritative Document References
- `SALES_AGENT_02_Business_Logic_Commission_Rules_v2.docx`:
  - **Section 5.1 (Supported calculation patterns with worked examples — Pattern B: Percentage of eligible sales)**: Documents $\text{Pool} = \text{eligible sales} \times \text{applicable rate}$.
  - **Section 11 (Business rules catalogue)**:
    - **BR-007**: *"The incentive rate is applied to the configured pool basis, not automatically to individual agent revenue."*
    - **BR-008**: *"No final pool can be calculated without a valid pool basis and applicable rule."*
  - **Section 12 (Decisions deliberately left configurable)**: Decision **D2** (*Pool base and formula: Eligible sales × rate (pattern B), optional cap; Status: Open*).
- `SALES_AGENT_03_Technical_Architecture_Database_Design_v2 (1).docx`:
  - **Section 8.1 (Example: calculate a draft pool)**: Demonstrates the API response format for an eligible sales base (`"poolBasis": { "type": "ELIGIBLE_SALES", "amount": "280000.00" }`).
  - **Section 10.2 (Column definitions)**: Table `incentive_calculations` persists `pool_basis_type`, `pool_basis_amount`, `rate`, `pool_unrounded`, and `pool_amount`.

### 5. Remaining Unresolved Questions & Dependencies
- **Production Target & Rate Schedule**: The actual target thresholds (e.g. ₹2,00,000, ₹2,50,000) and percentage rates (e.g. 10%, 20%) for production deployment remain subject to business definition and configuration.
- **Pool Caps & Floors**: Whether the business will configure a maximum monetary cap or minimum floor for monthly team payouts (Doc 02 §5.4).
- **Threshold Cliff Mitigation**: Whether the business accepts the single-threshold "cliff" (Doc 02 §5.3, Decision D6) or will define additional performance tiers.

---

## DEC-003: Agent Pool Allocation Method

### 1. Context & Business Rationale
Once the monthly team pool is approved, it must be distributed fairly among participating agents.

### 2. Approved Approach
- **Proportional to Sales Contribution (`SALES_CONTRIBUTION`)**: The preferred distribution method is directly proportional to each eligible agent's attributed qualifying sales contribution:
  $$\text{Agent Raw Share} = \text{Pool Amount} \times \left( \frac{\text{Agent Attributed Eligible Sales}}{\sum \text{Attributed Eligible Sales}} \right)$$
- **Merit-Driven Distribution**: Agents who generate a larger proportion of eligible sales receive a proportionately larger share of the incentive pool.
- **Precision & Rounding**: Allocation shares are truncated to paise (2 decimal places), with remaining fractional paise distributed deterministically using the largest-remainder method, breaking ties by ascending `agentCode` (Doc 02 §7).

### 3. Status
**Project Owner's Chosen Approach.**

### 4. Authoritative Document References
- `SALES_AGENT_02_Business_Logic_Commission_Rules_v2.docx`:
  - **Section 6.1 (Methods with worked examples — Sales contribution)**: Explicitly details the formula, strengths, and risks of sales contribution allocation, providing a fully worked numeric example (Doc 02 lines 283–313).
  - **Section 7 (Rounding and remainder algorithm)**: Details the largest-remainder algorithm with deterministic `agentCode` ascending tie-breaking.
  - **Section 11 (Business rules catalogue)**:
    - **BR-009**: *"Allocation totals must reconcile to the approved pool or show an explicitly retained remainder."*
    - **BR-017**: *"Pool rounds once on the pool; shares use largest-remainder so totals reconcile exactly."*
  - **Section 12 (Decisions deliberately left configurable)**: Decision **D3** (*Allocation method: Sales contribution; Status: Open*).

### 5. Remaining Unresolved Questions & Dependencies
- **Attribution Reconciliation Gap (Unassigned Sales)**:
  - Do attributed agent sales always sum to the total eligible sales base?
  - If some qualifying sales remain unassigned or in `PENDING_ATTRIBUTION` at period close, total attributed sales will be less than team eligible sales.
  - *Unresolved Business Rule*: Does unassigned revenue reduce the distributable pool, generate a retained company balance, or require 100% attribution resolution before calculation is permitted? Document 02 §11 BR-009 requires that allocation totals reconcile to the approved pool or show an explicitly retained remainder, but the governing business policy is not yet finalized.
- **Agent Eligibility Criteria (Decision D5)**:
  - Confirmation of exact eligibility cutoff (e.g. active on at least one day with an attributed sale vs active on the final calendar day of the month).
- **Zero-Sales Agents**:
  - Document 02 §6.1 confirms agents with zero attributed sales receive zero under the contribution method. Confirmation of whether any minimum guaranteed stipend or base allowance applies remains open.

---

## DEC-004: Phase 7.1 Security & Role-Based Authorization Enforcement

### 1. Context & Business Rationale
Phase 7 audit identified that prior to Phase 7.1, authentication middleware was only selectively applied, and role-based permissions were not enforced across business modules. Sensitive financial endpoints (such as rule publication, calculation approval, and payout recording) could be called without authentication or role validation.

### 2. Approved Approach & Security Hardening
- **Universal Route Protection**:
  - Applied `requireAuth` (`createAuthMiddleware(authService)`) to all business API route groups under `/api/v1`: Agents, Teams, Targets, Products, Commission Matrix, Invoices, Sales Tracking, Reports, Manager Dashboard, Incentive Rules, Sales, Calculations, Payouts, and Audit Logs.
  - Preserved public endpoints strictly required for health checks (`/health`, `/api/health`) and authentication (`POST /api/v1/auth/login`).
- **Cryptographic & Database-Backed Session Derivation**:
  - Authenticated identity and role are derived strictly from database-backed sessions (`auth_sessions` joined to `administrators`).
  - Client-supplied roles or identity headers (`x-user-role`, `x-actor-id`, etc.) are explicitly rejected/ignored.
  - Expired, revoked, or non-existent tokens are rejected with `401 UNAUTHENTICATED`.
  - Deactivated administrator accounts are rejected with `403 FORBIDDEN`.
- **Role Permission Matrix**:
  - `VIEWER`: Granted read-only (`GET`) access across all modules; blocked with `403 FORBIDDEN` from all create, update, delete, publish, or approve actions.
  - `PREPARER`: Permitted to draft operational records (invoices, sales, agents, products, teams, targets, draft rules, draft calculations); blocked with `403 FORBIDDEN` from publishing rules, approving calculations, recording payouts, and administrative lifecycle actions (deactivating agents/products, deleting matrix tiers).
  - `APPROVER`: Permitted to perform sensitive governance and financial actions (publishing rules, approving/rejecting calculation snapshots, recording/reversing payouts); blocked with `403 FORBIDDEN` from drafting operational invoices (enforcing four-eyes principle / separation of duties).
  - `ADMIN`: Possesses full administrative rights across all modules, including destructive or lifecycle actions (deactivating/activating agents and products, deleting matrix tiers).
- **Frontend Authentication Flow**:
  - Token stored in browser `sessionStorage` (cleared on tab close; avoids insecure permanent persistence).
  - Safe relative origin check ensures credentials (`Authorization: Bearer <token>`) are never leaked to external origins.
  - Automatic 401 handling clears invalid sessions and prompts the user to sign in; 403 handling renders distinct unauthorized feedback.

### 3. Status
**Completed and Verified with 44 Automated Security Tests and 15 Frontend Tests.**

### 4. Authoritative Document & Compliance References
- `SALES_AGENT_01_Product_Overview_and_Architecture_v2.docx`: §6 (Security, Session Management & Role Definitions).
- `SALES_AGENT_03_Technical_Architecture_and_APIs_v2.docx`: §8 (Authentication, Authorization & Role Capabilities).


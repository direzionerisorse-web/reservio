# Nora Governed Labor Sources

## Scope
- Phase: `N.sources.official.1`
- Purpose: governed labor/CCNL source base for future `N.labor.cost.1`
- Status: schema and seed are imported as `draft`; Nora must not treat them as production truth until review promotion.

## Database Import Order
Run the Supabase migrations in timestamp order:

1. `supabase/migrations/20260422130100_governed_labor_sources_schema.sql`
2. `supabase/migrations/20260422130200_governed_labor_sources_seed_reference_cases.sql`
3. `supabase/migrations/20260422130300_governed_labor_sources_seed_levels.sql`
4. `supabase/migrations/202630012043_review_fipe_labor_sources.sql`
5. `supabase/migrations/202630012044_review_fipe_general_ccnl_levels.sql`
6. `supabase/migrations/202630012045_labor_cost_net_parameters_contract.sql`
7. `supabase/migrations/202630012046_labor_interview_bands_schema.sql`
8. `supabase/migrations/202630012047_seed_labor_interview_bands_candidate.sql`
9. `supabase/migrations/202630012048_review_labor_interview_bands_practice.sql`
10. `supabase/migrations/202630012049_labor_contract_rules_schema.sql`
11. `supabase/migrations/202630012050_labor_contract_rules_unique_fix.sql`
12. `supabase/migrations/202630012051_seed_labor_contract_rules_candidate.sql`

The seed imports metadata and structured rows only. It does not upload physical PDF/XLS files.

## Storage Placement
Create or use a Supabase Storage bucket named:

```text
regulated-sources
```

Recommended paths:

```text
regulated-sources/fipe/2024/rinnovo_ccnl_pubblici_esercizi_2024.pdf
regulated-sources/fipe/2024/tabelle_retributive_ccnl_2024.pdf
regulated-sources/fipe/2024/allegati_ccnl_2024.pdf
regulated-sources/tenant/64291b96-82e5-4c7f-a5d2-4b2a10e06eaf/cost-prospects/pubblici-esercizi-confcommercio/
regulated-sources/tenant/64291b96-82e5-4c7f-a5d2-4b2a10e06eaf/cost-prospects/pubblici-esercizi-confimprenditori/
regulated-sources/tenant/64291b96-82e5-4c7f-a5d2-4b2a10e06eaf/declaratorie/
regulated-sources/tenant/64291b96-82e5-4c7f-a5d2-4b2a10e06eaf/mansionari/
```

The current seed already stores `storage_path`, `file_name`, `file_hash_sha256`, `source_key`, `review_status`, and `citable`.

## Review Rules
- All imported seed rows start as `draft`.
- All imported seed rows start as `citable = false`.
- Nora reads only governed views with `review_status = 'reviewed'` and citable source gates.
- Promoting a source or row to `reviewed` must be a human/admin action.
- Physical files must match `file_hash_sha256` before promotion.
- `N.sources.review.1` promotes only hash/path verified FIPE mother PDFs:
- `SRC-FIPE-RINNOVO-2024`: `reviewed`, `citable = true`
- `SRC-FIPE-TAB-2024`: `reviewed`, `citable = true`
- `SRC-FIPE-ALLEGATI-2024`: `reviewed`, `citable = false` until a concrete use case needs accessory/profiles material.
- `N.labor.levels.review.1` promotes only `labor_ccnl_levels.table_variant = 'general'` rows from `SRC-FIPE-TAB-2024`.
- The general level review checks:
- `SRC-FIPE-TAB-2024` is already `reviewed` and `citable`
- exactly 50 expected general rows exist: 10 levels across 5 economic dates
- `monthly_base_pay + contingency + edr + other_fixed_items = monthly_total`
- page references point to FIPE 2024 tables
- `aziende_minori`, `labor_extra_surroga_rates`, `labor_cost_parameters`, reference cases, declaratorie and mansionari remain separately gated.
- `N.labor.params.1` extends `labor_cost_parameters` for employer-cost and worker-net estimates. It adds fields for calculation scope, gross months, standard weekly hours, employee contribution rate, tax method, regional/municipal addizionali, detractions policy, structured assumptions, excluded items, estimate precision and consultant-review requirement.
- `N.labor.params.1` does not seed rates and does not promote any parameter to `reviewed`.
- `N.labor.negotiation.1` adds `labor_interview_bands`, a separate table for hiring-interview ranges. These bands are useful for owner/candidate conversations and negotiation, not definitive payroll truth.
- Nora can use interview bands only from `v_nora_labor_interview_bands`, which requires `review_status = 'reviewed'`, `use_context = 'interview'`, and confidence in `practice_band`, `governed_estimate`, or `consultant_validated`.
- `N.labor.negotiation.1` also imports the GPT-normalized first candidate set as `draft`/`candidate`: 30 rows, levels `qa/qb/1/2/3/4/5/6s/6/7`, hours `20/30/40`, active FIPE window `2025-06-01` to `2026-05-31`, source `SRC-FIPE-TAB-2024`.
- After DB verification, `N.labor.negotiation.1` promotes those 30 rows to `reviewed`/`practice_band`. This means Nora may use them as interview ranges, while still explaining that they are not definitive payslips.
- `N.labor.negotiation.2` connects runtime Nora to `v_nora_labor_interview_bands` through `assistant_nora_labor_interview_bands.ts`. The helper detects labor/interview intent, extracts level and hours where present, reads only reviewed practice bands from the governed view, and exposes concrete ranges to the prompt/meta/log.
- `N.labor.export.1` adds a tenant-safe export route for the same governed bands: `GET /api/assistant_v7/labor_interview_export?restaurantId=...&level=4&hours=40&format=csv|docx`. It requires a bearer token, checks `restaurant_members`, reads only `v_nora_labor_interview_bands`, and returns an Excel-friendly CSV or Word DOCX.
- `N.labor.export.2` connects the Nora widget to that route. The UI shows Excel/Word actions only when runtime meta confirms a ready governed band; the client downloads through the export route with the current Supabase bearer token.
- `N.labor.negotiation.3` adds a separate runtime lane for hiring negotiation. It may read `labor_interview_bands` rows with `review_status='draft'` and `confidence='candidate'` only when `use_context='interview'`, `source_key='SRC-FIPE-TAB-2024'`, the current date is inside validity, and the request is a colloquio/assunzione/retribuzione negotiation request.
- `N.labor.rules.1` adds `labor_contract_rules`, a separate governed table for non-payroll CCNL rules: trial period, paid leave, ROL/permits, TFR, 13th/14th month, sick leave, notice, disciplinary rules, overtime, night work and Sunday/holiday work. It does not seed or promote any rule yet.
- `docs/nora-labor-contract-rules-gpt-brief.md` defines the candidate-pack prompt for extracting those rules without inventing values.
- `N.labor.rules.2` imports the external-enriched contract-rule pack as draft/candidate only and adds `docs/nora-labor-contract-rules-review-shortlist.md` to separate FIPE-official rows from consultant-check rows.
- `N.labor.rules.2.fix` normalizes the seasonal-overtime candidate row in `202630012051_seed_labor_contract_rules_candidate.sql`: `valid_from` is now `2024-06-05` instead of `null`, matching the table's required date gate while keeping the row `draft/candidate`.
- `N.labor.rules.3` promotes 40 FIPE core rules to `reviewed/practice_rule` and makes the FIPE web-text sources `TITOLO V/VII/VIII` reviewed/citable. It deliberately keeps 40 secondary trial/notice duration rows and the non-citable `SRC-FIPE-ALLEGATI-2024` seasonal-overtime row in draft. The Nora view now also requires `valid_from <= current_date`.
- `N.labor.rules.4` adds two reviewed numeric rules from FIPE Titolo V for complete hiring sheets: annual holidays/ferie = 26 days and ROL/reduction = 104 annual hours. It requires `SRC-FIPE-TITOLO-V-2025` to be reviewed/citable before applying.
- `N.labor.level_sheet.1` adds a composed owner sheet lane for prompts like `preparami la scheda di un 6 livello 40 ore`: it combines interview compensation bands, trial-period candidate days, ferie/ROL numeric rules, 13th/14th gross references, TFR, sick leave and selected premiums in one answer.

## Nora Behavior
Until the relevant rows and sources are reviewed:

- Nora can say that source material is present but not yet approved.
- Nora can prepare a calculation sheet with known/missing fields.
- Nora cannot present CCNL pay, employer cost, contribution rates, INAIL, TFR, thirteenth/fourteenth month, trial period, or net salary as final truth.

After `N.labor.levels.review.1`, Nora may use the reviewed general table rows for governed gross monthly table values (`monthly_base_pay`, `contingency`, `monthly_total`) by level and effective date. This still is not a full employer-cost or net-pay calculation.

After `N.labor.params.1`, the database can hold the parameter sets needed for employer cost and worker net salary, but Nora still cannot calculate those values until reviewed parameter rows exist.

After `N.labor.negotiation.1`, the database can hold interview bands for practical hiring conversations. The first GPT pack has been normalized using `docs/nora-labor-interview-bands-gpt-brief.md`, seeded as `draft`/`candidate`, and then prepared for promotion to `reviewed`/`practice_band` after count and source checks.

After `N.labor.negotiation.2`, Nora can receive the reviewed practice bands in runtime context. When a level and hours match, Nora should answer with the concrete range; when only the level is known, Nora can show the available 20/30/40 hour bands or ask the single blocking question.

After `N.labor.export.1`, Nora may say that the range can become a downloadable hiring sheet when the interface exposes the action. The export is still based on the governed view and must keep the same disclaimer: interview range, not definitive payslip.

After `N.labor.export.2`, the widget exposes the action: if `noraLaborInterviewBandsSourceState = ready` and rows exist, the assistant bubble shows Excel and Word download buttons. No file is generated from free text; the route receives `restaurantId`, `level`, optional `hours`, and `format`.

After `N.labor.negotiation.3`, draft/candidate rows can be used for interview conversation only. Nora must clearly frame them as operational candidate bands, not payroll truth; she must not use `labor_cost_parameters`, must not promise a payslip number, and must not ask for a consultant table before giving the candidate band if the band exists. The same resolver also accepts rows already promoted to `reviewed/practice_band`, because some live databases may have the promotion applied; export actions remain enabled only for reviewed/practice/governed/validated rows.

After the export cleanup, CSV/DOCX outputs must be usable in a real hiring conversation: no restaurant UUID, no confidence/debug fields, no raw `MANCANTE` text. The DOCX should present one readable band table plus a short candidate wording and final verification notes.

After `N.human.rhythm.1`, no labor source/schema rule changes. The new rhythm block only shapes the conversation: Nora should keep hiring answers natural, avoid internal words, use existing interview bands when present, and end with one practical next move plus the consultant verification note when needed.

After `N.voice.1`, no labor source/schema rule changes. The browser/local voice profile is only output shaping for spoken Nora replies and does not change governed labor values, eligibility, export rules or consultant verification notes.

After `N.voice.2`, no labor source/schema rule changes. The per-device voice selector affects only spoken output preference in the widget and does not alter labor answers, export eligibility or governed data.

If `Google italiano` is available on the device, the widget may expose only that browser voice and hide the rest. This is still output shaping only and does not change any governed labor logic.

After `N.memory.restaurant.1`, no labor source/schema rule changes. The restaurant-working-memory block only helps Nora read recurring operational traces already present in tenant memory; it must stay soft, avoid invented habits, and never override governed labor data, interview bands, export eligibility or consultant verification notes.

After `N.memory.preferences.1`, no labor source/schema rule changes. The restaurant-operating-preferences block only helps Nora read recurring operating preferences already visible in tenant memory and saved decisions; it must stay soft, avoid invented procedures or hierarchies, and never override governed labor data, interview bands, export eligibility or consultant verification notes.

After `N.memory.decisions.1`, no labor source/schema rule changes. The restaurant-decision-continuity block only helps Nora read recurring decision continuity already visible in tenant memory and saved decisions; it must stay soft, avoid invented priorities or owners, and never override governed labor data, interview bands, export eligibility or consultant verification notes.

After `N.human.tone.1`, no labor source/schema rule changes. Tone cleanup only affects user-facing wording. It must make Nora sound more human and less like a framework or dashboard, without changing governed labor values, interview-band handling, export eligibility or consultant verification notes.

After the live wording/carryover cleanup, a broad new hiring-pay question must not inherit the previous level/hours automatically. Runtime can carry previous level or hours only for short or comparative follow-ups, while exported and spoken amounts should use Italian money formatting and natural restaurant-owner wording.

After `N.labor.rules.1`, Nora has a fail-closed runtime lane for non-payroll labor rules. If reviewed rows exist in `v_nora_labor_contract_rules`, Nora can answer from them with source/article/page references. If no reviewed row exists, Nora must not invent days, accruals, TFR, disciplinary steps or notice periods; she should say the rule is not yet reviewed inside WePAX and ask for the minimum source/level needed.

After `N.labor.rules.2`, the database can receive 81 candidate contract-rule rows. They remain invisible to Nora's authoritative view until both source and rule rows are reviewed. The initial split is 41 FIPE-official rows closer to review and 40 consultant-check rows for trial durations and notice durations.

After `N.labor.rules.3`, Nora can answer from the 40 reviewed FIPE core labor rules: general trial-period rules, holidays/ferie, ROL absence accrual, paid leaves, sick leave/comporto basics, TFR basics, 13th/14th month clauses, disciplinary ladder/procedure, overtime authorization/annual cap, night work, Sunday/holiday work and non-duration notice rules. Exact trial durations by level and exact notice durations by level/seniority remain unavailable until primary-table or consultant review.

After `N.labor.rules.3.trial_hint`, Nora may show a level-specific trial-period duration only as an explicit "indicazione da confermare" when the user asks for a concrete level. This reads the still-draft `SRC-FILCAMS-SINTESI-2025` row directly and separately from `v_nora_labor_contract_rules`; it does not promote the row, does not make the source citable and must not present the duration as final CCNL truth.

After `N.labor.rules.4` and `N.labor.level_sheet.1`, Nora can prepare a single hiring sheet for a level/hour combination. The sheet may include gross table pay, net range, employer-cost range, trial days as candidate-to-confirm, 26 annual holidays/ferie, 104 annual ROL hours, 13th/14th gross monthly references, TFR note, sick leave/comporto and key premium notes. Export CSV/DOCX now includes the same contract-summary section.

After the sheet polish, Nora highlights the net range and trial-period days in chat. The DOCX export uses a clearer band table plus a contract-summary table, with the net range and trial-period value emphasized; CSV keeps explicit value columns for Excel filtering/printing.

After `N.labor.level_sheet.2`, the live chat answer is shaped for the restaurant owner: it opens with the usable number, keeps net range and trial period visible, reduces technical listing, uses one final caution note, and answers level-specific trial-period questions with the duration first.

After `N.owner.staff_strategy.1`, no labor source/schema rule changes. The new staff-strategy router only affects owner requests about turni, orari, squadra, copertura and reparti, plus generic help wording; it must not change governed labor values, CCNL sources, interview bands, exports, consultant guardrails or payroll truth.

After `N.owner.staff_roles.1`, no labor source/schema rule changes. Staff planning must read the actual local figure before proposing a name: commis, runner, bar and pass profiles cannot be assigned as sala responsibility just to fill coverage. If no suitable lead exists, Nora must keep the role open and explain it in owner-facing language.

After `N.owner.staff_planner_write.1`, no governed labor source/schema rule changes. The staff planner bridge may expose Nora's weekly staff proposal to the day planner as operational draft rows with real staff names, departments and figures. This remains schedule assistance only: it does not affect payroll, attendance truth, entitlement, absence rules, CCNL interpretation, labor exports or consultant guardrails.

After `W.staff.planner.2`, no labor source/schema rule changes. The simpler staff planner UI only changes how the restaurant owner sees and opens schedule work: weekly coverage first, day/reparto action first, advanced tables/tools behind `Strumenti`. It must not alter governed labor values, payroll truth, export eligibility or consultant guardrails.

After `W.staff.planner.3`, no governed labor source/schema rule changes. The Day Planner simple view writes operational daily absences into existing `staff_absences` (`vacation`, `sick`, `other`) and removes that day's operational shifts when a person is marked absent. This is schedule state only; it does not calculate payroll, ferie balances, sick-pay entitlement, CCNL truth or consultant-reviewed labor values.

After `W.staff.planner.4`, no governed labor source/schema rule changes. The print layout and simple end-of-service presence check are operational UI only. `Presente` uses existing check-in flow; `Non venuto` marks an operational absence for that date without calculating pay, entitlement, disciplinary effects or labor-source truth.

The `Trascrivi presenze` notification is only a UI reminder to open the end-of-service check. It does not change labor rules, absence entitlements, payroll truth or governed source eligibility.

Director/Nora presence reminders are operational prompts only. They can point the owner to `Fine servizio`/`Trascrivi presenze`, but they must not infer payroll, absence entitlement, no-show discipline or CCNL consequences from a missing presence.

When reviewed data exists, `N.labor.cost.1` should let Nora produce an indicative cost, clearly framed:

- based on governed WePAX sources available at that moment
- useful as an operational estimate
- possibly subject to small differences from contribution, INAIL, contract, territorial, company, or consultant-specific factors
- final precision to be confirmed by the labor consultant

After `N.sources.review.1`, Nora may know that the two main FIPE PDFs are governed/citable sources. After `N.labor.levels.review.1`, general table level rows are reviewed too. The next governed steps are:

1. decide whether/when to review `aziende_minori` and extra/surroga rows
2. ask GPT or the labor consultant for a candidate parameter pack using `docs/nora-labor-params-gpt-brief.md`
3. import candidate parameter rows as `draft`
4. review/validate employer-cost and worker-net parameter rows
5. connect `N.labor.cost.2` to the reviewed views for an orientative monthly/yearly estimate
6. apply the candidate interview-band seed and verify the 30 draft rows
7. apply the practice-band promotion only if the 30 rows and FIPE source checks pass
8. test Nora runtime from the tenant with real prompts: `quanto mi costa assumere un 4 livello 40 ore`, `che netto prende`, `e se faccio 30 ore?`
9. test the connected UI action/button against `labor_interview_export` for CSV/DOCX download
10. test the candidate negotiation lane with draft rows: `nora quanto mi costa un cameriere chef de rang 4° livello a 40 ore?`, `sono in fase di colloquio, aiutami con le retribuzioni`, `ok aiutami con le assunzioni`
11. prepare the `N.labor.rules.1` candidate pack with `docs/nora-labor-contract-rules-gpt-brief.md`
12. import candidate rule rows as `draft` only, then review/promote rule families one at a time

## Current Tables
- `regulated_sources`: governed source metadata
- `labor_ccnl_levels`: structured CCNL level rows
- `labor_extra_surroga_rates`: extra/surroga rates
- `labor_cost_parameters`: contribution/cost parameters, still to be populated later
- `labor_cost_reference_cases`: consultant/simulation cases for validation and tests
- `labor_interview_bands`: practical candidate interview ranges for negotiation, separate from definitive payroll calculations
- `labor_contract_rules`: governed non-payroll CCNL rules, separate from compensation bands and payroll calculations

## Nora Views
- `v_nora_regulated_sources`
- `v_nora_labor_ccnl_levels`
- `v_nora_labor_extra_surroga_rates`
- `v_nora_labor_cost_parameters`
- `v_nora_labor_interview_bands`
- `v_nora_labor_contract_rules`

The authoritative views use the reviewed/citable gate. The migration also enables RLS on source tables and uses security-invoker views so tenant access policies are not bypassed by accident.
Reference cases intentionally stay outside Nora's authoritative citation views; they are for later reviewed validation/comparison flows.

After `W.events.agenda.4`, no governed labor source/schema rule changes. The Events agenda and new-event prefill changes are UI-only: they improve calendar-to-event flow and card readability, but do not affect labor values, payroll truth, absence entitlement, CCNL sources, export eligibility, or consultant guardrails.

After `W.events.hub.1`, no governed labor source/schema rule changes. The Events hub redesign is UI-only and changes navigation/readability, not labor values, payroll truth, CCNL source gates, exports, absence entitlement, or consultant guardrails.

After `W.events.ops.1`, no governed labor source/schema rule changes. The Events board now separates future/today work from past event dates in the UI only. It does not infer labor entitlement, payroll effects, CCNL consequences, absence rules, exports, or consultant-reviewed truth.

The colored numeric Events hub signals are also UI-only. They summarize existing event rows for operator attention and do not change governed labor data, payroll truth, CCNL gates, exports, absence entitlement, or consultant guardrails.

The later Events hub visual correction is UI-only too: it changes priority hierarchy, color usage, and navigation clarity on `/admin/events`, without changing governed labor data or source eligibility.

After `W.events.menu.1`, menu builder and print/PDF changes are UI/document-output only. They do not change governed labor source/schema data, payroll truth, CCNL gates, exports for labor, absence entitlement, or consultant guardrails.

After `W.events.menu.2`, the menu-list selector change on `/admin/events/menus` is UI-only. It changes navigation and readability only, with no impact on governed labor data, payroll truth, labor exports, CCNL gates, absence entitlement, or consultant guardrails.

After `W.events.menu.3`, local menu-base creation/edit/delete is still UI/menu-template behavior only. It stores restaurant menu bases in browser-local state and passes menu text/prices to the builder; it does not affect governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, or consultant guardrails.

After `W.events.menu.builder.1`, the menu builder preview simplification is UI/document-output behavior only. It changes layout and readability for customer menu proposals, with no impact on governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

After `W.events.menu.share.1`, WhatsApp/email sharing from the menu builder is UI/browser-assisted customer communication only. It does not alter governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

The later formal menu print/PDF polish is still document-output only. It changes customer proposal layout and wording, not governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

The category-based menu builder change is still UI/menu-proposal behavior only. It structures customer menu items by course category and hides empty categories, with no impact on governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

The menu-flow unification is UI/navigation behavior only. It removes duplicate draft/use actions and does not alter governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

The final Events menu alignment on saved print and single event sheet is UI/document-display behavior only. It does not alter governed labor data, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

After `N.learning.outcome.1`, no governed labor source/schema rule changes. The outcome-learning step only changes Nora runtime prompting from existing tenant memory: it may notice soft operational outcomes such as closed points, stalled/reopened points, and handovers after verified action, then expose an internal `outcomeAction` for conversation shaping. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

After `N.staff.local_roster.1`, no governed labor source/schema rule changes. The staff planning step only changes Nora's runtime handling of staff-planning answers: weekly standard planning can use active staff names as planning candidates and draft a candidate week trace, but not as payroll, attendance, entitlement, absence, CCNL, or labor-source truth. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, or consultant guardrails.

After `N.human.presence.1`, no governed labor source/schema rule changes. The step only changes Nora's conversation rhythm and final wording cleanup so she sounds more present and less scripted. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, consultant guardrails, or regulated-source eligibility.

After `N.empathy.operational.1`, no governed labor source/schema rule changes. The step only adds an operational-empathy runtime block for Nora's posture, openings, decision support and truth boundaries. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, consultant guardrails, regulated-source eligibility, staff attendance truth, or planner writes.

After `N.director.response_plan.1`, no governed labor source/schema rule changes. The step only adds a director-response runtime plan and probe for Nora's final answer structure: decision, evidence, missing data, short action sequence, checkpoint, memory use and truth boundary. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, consultant guardrails, regulated-source eligibility, staff attendance truth, staff scheduling writes, or source promotion.

After `N.continuity.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic conversation-continuity rehearsal for Nora short follow-ups and exposes its verdict in runtime prompt/meta. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, consultant guardrails, regulated-source eligibility, staff attendance truth, staff scheduling writes, or source promotion.

After `N.expert.dialogue.1`, no governed labor source/schema rule changes. The step only adds an expert-dialogue runtime lens for Nora's answer posture, counsel, practical training, weak-assumption challenge and source-bound expert framing. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, source review status, consultant guardrails, regulated-source eligibility, staff attendance truth, staff scheduling writes, or source promotion.
## Nota 2026-05-05 - Nora Answer Quality Contract

Il passo `N.answer.quality.1` non cambia le fonti governate lavoro, le regole CCNL, i calcoli paga, gli stati di presidio o le soglie fail-closed. Aggiunge solo un contratto di qualita per la forma finale della risposta visibile di Nora: risposta prima della spiegazione, linguaggio da ristoratore, una sola domanda quando serve, confini di verita espliciti e blocco di parole interne nelle risposte al locale.

After `N.answer.quality.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic answer-quality rehearsal for Nora's final visible response shape. It checks owner counsel, staff training, regulated presidio, missing-data and direct-answer forms, but it does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.visible.language.guard.1`, no governed labor source/schema rule changes. The step only adds a final visible-language guard for Nora's owner-facing wording. It replaces internal or technical terms with restaurant-owner language and does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.reasoning.compass.1`, no governed labor source/schema rule changes. The step only adds a final reasoning compass for Nora's owner-facing answer posture: choose a line, explain the practical criterion, flag the risk and close with an operational move. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.reasoning.compass.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic rehearsal for Nora's final reasoning compass on owner-facing restaurant cases: owner choice, practical criterion, staff training, regulated presidio and operational reorder. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.restaurant.web_sources.1`, no governed labor source/schema rule changes. The step only clarifies Nora's runtime source-response policy for external web sources: web can support updates, comparison and documentation, but it remains external and cannot become tenant procedure, payroll truth, CCNL truth, source promotion, labor export eligibility, absence entitlement, consultant guardrail, staff attendance truth or planner write.

After `N.restaurant.web_sources.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic rehearsal for the external web-source contract. It checks that web sources stay external, tenant/governed truth remains first, regulated topics remain protected and visible citations require present sources. It does not alter labor values, payroll truth, CCNL gates, labor exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

The follow-up fix for `N.restaurant.web_sources.rehearsal.1` also has no governed labor source/schema impact. It only aligns TypeScript fixtures with the web-source audit fields and improves short-follow-up handling for regulated topics such as allergens, HACCP, CCNL and privacy. It does not promote sources, change labor values, enable exports, calculate payroll, alter absence entitlement or write planner/staff attendance truth.

After `N.web_source.answer_framing.1`, no governed labor source/schema rule changes. The step only adds a prompt-facing answer-framing helper for external web sources. It tells Nora to answer first, cite or describe external references after, continue a clear `ricerca fonti` follow-up on the active topic, and keep regulated topics separated between external reference, tenant/local procedure and competent-human confirmation. It does not search, persist, ingest, promote or cite governed labor sources; it does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.research.dialogue.1`, no governed labor source/schema rule changes. The step only adds a research/source dialogue regia and deterministic rehearsal for Nora's visible answer behavior when the owner asks for web research, sources, benchmarks or regulated-source checks. It keeps external references separate from tenant/local procedures and competent-human confirmation, and it does not search, persist, ingest, promote, review or cite governed labor sources. It does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.web.evidence_state.1`, no governed labor source/schema rule changes. The step only exposes the already-computed web context state to Nora's final-answer regia: sources ready, needed but unavailable, not needed or off. It may show external source titles/domains as answer-shaping context when present, or block fake citations when absent. It does not search, persist, ingest, promote, review or cite governed labor sources, and it does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.collaborative.voice.1`, no governed labor source/schema rule changes. The step only adds Nora collaborative-voice prompting and rehearsal for conversational presence: continuing short follow-ups, co-directing with the owner, repairing weak answers, staying calm under service pressure, handling web/source requests, and keeping regulated topics prudent. It does not search, persist, ingest, promote, review or cite governed labor sources, and it does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.web.source_hierarchy.1`, no governed labor source/schema rule changes. The step only adds a prompt/runtime hierarchy for source discipline: WePAX live data, operational memory, tenant docs/procedures, governed reviewed sources, declared external web, and Nora general craft as support only. It does not search, persist, ingest, promote, review or cite governed labor sources, and it does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.web.source_disclosure.1`, no governed labor source/schema rule changes. The step only adds a prompt/runtime disclosure discipline for Nora's visible answer: when useful, she may show short `Da dove arriva` lines for WePAX data, operational memory, tenant procedures, governed/reviewed sources or declared external web; when a source is missing, she must use `Da verificare` instead of inventing citations. It does not search, persist, ingest, promote, review or cite governed labor sources, and it does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth or planner writes.

After `N.web.cache.1`, no governed labor source/schema rule changes. The step only adds an in-process cache for public web search sources before calling Brave/provider. The cache can reuse public external search sources across restaurants only when the query is not tenant-specific or private; it does not cache final Nora answers, tenant decisions, governed labor truth, source promotion, exports, payroll data, absence entitlement, staff attendance truth or planner writes. Governed labor views and reviewed/citable gates remain authoritative when available.

After `N.web.cache.db.1`, no governed labor source/schema rule changes. The step adds a separate global-public table `nora_web_search_cache` for reusable external web-source lookup cards. It can persist safe public source results for future searches, but it does not create, review, promote, cite or alter governed labor sources; it does not change CCNL rules, labor values, exports, payroll truth, absence entitlement, consultant guardrails, staff attendance truth or planner writes. External cached sources remain external cache entries only, while governed labor views and reviewed/citable gates remain authoritative.

After `N.web.knowledge_candidate.1`, no governed labor source/schema rule changes. The step adds a separate global-public review queue `nora_web_knowledge_candidates` for external web-source bundles. Rows are candidates only: they do not become governed labor sources, reviewed CCNL rules, payroll truth, labor export eligibility, absence entitlement, consultant guardrails, tenant procedures, staff attendance truth or planner writes. A later human/admin review would be required before any external material could be promoted into a governed or internal source.

After `N.web.provider_quota.1`, no governed labor source/schema rule changes. The step adds a separate provider-usage ledger `nora_web_provider_usage` and runtime quota checks before external web provider calls. It records provider/month metadata and a query hash only; it does not store raw tenant questions, customer data, labor rules, source excerpts, payroll truth, export eligibility, absence entitlement, consultant guardrails, tenant procedures, staff attendance truth or planner writes. Governed labor views and reviewed/citable gates remain authoritative.

After `N.web.providers.1`, no governed labor source/schema rule changes. The step adds real fallback calls for Tavily, Serper and Gemini grounding alongside Brave, but provider results remain external web sources only. They do not become governed labor sources, reviewed CCNL rules, payroll truth, labor export eligibility, absence entitlement, consultant guardrails, tenant procedures, staff attendance truth or planner writes. Governed labor views and reviewed/citable gates remain authoritative.

After `N.continuity.settings_followup.1` / `N.continuity.cross_context_followup.1`, no governed labor source/schema rule changes. The step only prevents page/task local continuations from hijacking protected short conversation follow-ups such as checklist, source, correction, staff/customer version or WhatsApp transforms after an active topic. It does not alter labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth, planner writes, provider behavior, web cache tables or governed-source review status.

After `N.direct.command.1` / `N.direct.command.rubrica.1`, no governed labor source/schema rule changes. The step adds a direct-command guard for explicit owner commands such as opening WhatsApp, and a tenant-scoped read of `customers` only when the owner asks to take the phone from the address book. It does not add schema, automatic sending, web provider behavior, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth, planner writes, web cache tables or governed-source review status.

After `N.intention.memory.1`, no governed labor source/schema rule changes. The step adds a short in-process tenant/session-scoped intention memory for live owner goals, initially direct WhatsApp goals with missing phone/contact lookup. It does not add schema, automatic sending, web provider behavior, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, source promotion, staff attendance truth, planner writes, web cache tables or governed-source review status.

After `N.intent.core.1`, no governed labor source/schema rule changes. The step adds an in-process intention classifier and prompt block for owner goals including regulated guidance, food cost, source research and system actions. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables or automatic sending. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.intent.reply.1`, no governed labor source/schema rule changes. The step only maps the intention classifier to prompt-level answer posture such as regulated advisor, food-cost controller, source researcher or operational director. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables or automatic sending. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.domain.memory.1`, no governed labor source/schema rule changes. The step adds only an in-process tenant/session-scoped domain working memory for Nora's conversation table: domain, intention kind, reply posture, recent goals, source/prudence signals, missing slots and answer shape. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables or automatic sending. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.domain.director_bridge.1`, no governed labor source/schema rule changes. The step only passes domain working memory into the right-hemisphere response regia and adds a prompt-level bridge between domain memory, director plan, answer quality and reasoning compass. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables, source review or automatic sending. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.owner.next_move.1`, no governed labor source/schema rule changes. The step only adds a prompt-level owner next-move planner for visible answer behavior: ready output, one blocking detail, source verification, regulated sequencing, calculation when data is ready or system action when already supported. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables, source review, automatic sending or automatic saving. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.owner.next_move.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic rehearsal for Nora's owner next-move behavior across hospitality ideas, checklist follow-up, allergen source research, food-cost missing numbers, WhatsApp action and public-exercise compliance. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables, source review, automatic sending or automatic saving. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.memory.governance.1`, no governed labor source/schema rule changes. The step adds a runtime memory-governance gate before Nora's persistent operational memory write path. It can block persistent writes when the live domain is regulated, source-backed external web, food-cost without verified inputs or weak conversational noise. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables, source review, automatic sending or automatic saving. Regulated and food-cost answers remain fail-closed and source/prudence bound.

After `N.memory.governance.rehearsal.1`, no governed labor source/schema rule changes. The step only adds a deterministic rehearsal for Nora's memory-governance contract: strong operational candidate, regulated topic, external source, food-cost without verified inputs, session-only topic and weak noise. It does not add schema, governed-source promotion, labor values, payroll truth, CCNL gates, exports, absence entitlement, consultant guardrails, staff attendance truth, planner writes, web provider behavior, web cache tables, source review, automatic sending or automatic saving. Regulated and food-cost answers remain fail-closed and source/prudence bound.

Future Admin Menu backlog note: the planned `/admin/menu` food-cost workspace is a future admin/menu feature, not a governed-labor source change. Its proposed tables are menu/ingredient/recipe/menu-item/price-check tables, tenant-scoped by `restaurant_id`; they must not alter governed labor source schemas, CCNL gates, payroll truth, labor exports, absence entitlement, consultant guardrails, staff attendance truth or planner writes. Any future price checks remain menu/market-price support and must not become governed labor sources.

After `N.memory.identity.1`, no governed labor source/schema rules change. The step only adds a runtime memory-identity layer and deterministic rehearsal before Nora's memory-governance gate. It separates operational memory, local preference, open decision, external source, numeric data, regulated rule, session context and noise before any persistent-memory decision. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains governed only through reviewed/citable labor-source views and competent review gates.

After `N.memory.recall_policy.1`, no governed labor source/schema rules change. The step only adds a runtime recall policy and deterministic rehearsal for when Nora may use already loaded memory in a visible answer. It can use saved operational memory only when relevant, keep session traces bounded, require verification for regulated rules, external sources and numeric data, and block weak noise. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Governed labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.memory.decay.1`, no governed labor source/schema rules change. The step only adds a runtime decay policy and deterministic rehearsal for already loaded Nora memory. It distinguishes protected saved operational decisions, fresh context, soft session continuity, memory to verify and expired/blocked traces. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.memory.claim_contract.1`, no governed labor source/schema rules change. The step only adds a runtime contract, deterministic rehearsal and final-answer audit for what Nora may visibly say about memory. It can allow a saved-memory confirmation only after verified system write, allow recall only for existing relevant memory, and remove unconfirmed save/recall/learning claims from the final answer. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.human.whatsapp_presence.1`, no governed labor source/schema rules change. The step only adds a final-answer tone policy for lightweight WhatsApp-style emoticons in safe owner-facing operational replies. It explicitly blocks emoticons for regulated topics, CCNL/labor, HACCP, privacy, missing sources, errors, memory/save claims, uncertain numbers and critical warnings. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.human.followthrough.1`, no governed labor source/schema rules change. The step only adds prompt-level and final-answer shaping for Nora's safe owner-facing human follow-through: short openings such as `Ti preparo una prima traccia:` or `Io qui starei corta:` when the answer is already operational and safe. It explicitly blocks this shaping for CCNL/labor, HACCP, privacy, allergens, public-exercise compliance, missing sources, food-cost inputs, uncertain numbers, errors, critical warnings and memory/save claims. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.prompt.compression.1`, no governed labor source/schema rules change. The step only compresses and deduplicates Nora's stable prompt text in `assistant_nora_prompt.ts`, preserving flow discipline, source prudence, memory boundaries, JSON response contract and owner-facing answer rules. It also adds an explicit visible-answer ban for internal/technical terms such as builder, debug, runtime, fallback, intent, router, flow, task state, LLM, RAG, endpoint, provider, raw and JSON. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.owner.decision_dialogue.1`, no governed labor source/schema rules change. The step only adds a prompt/runtime owner-decision dialogue regia and deterministic rehearsal for Nora's visible answer behavior when the owner asks for a recommendation, comparison, gentle correction or refinement. It may make Nora take a practical position, compare at most two options, challenge weak operational ideas gently and keep one next move, but it must protect CCNL/labor, HACCP, privacy, allergens, sources and numeric claims when the real basis is missing. It does not add schema, promote sources, alter labor values, change CCNL gates, enable exports, affect absence entitlement, change consultant guardrails, modify staff attendance truth or write planner data. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.owner.decision_register.1`, no governed labor source/schema rules change. The step only adds a prompt/runtime owner-decision register and deterministic rehearsal to distinguish immediate service decisions from strategic owner decisions, operational planning and regulated/prudent topics. It may change the visible answer cadence and depth, including explicit uncertainty for strategic hiring/management choices, but it must not alter CCNL/labor values, reviewed-source gates, export eligibility, payroll truth, absence entitlement, consultant guardrails, staff attendance truth or planner writes. Regulated labor material remains controlled by reviewed/citable source views and competent review gates.

After `N.owner.decision_register.boundary.1`, no governed labor source/schema rules change. The step only adds a prompt/runtime boundary audit for owner decisions with mixed service urgency and strategic weight, including staff or station moves during a shift when they affect service coverage, guest experience, quality standard or team surface. It evaluates reversibility, impact surfaces, impact priority, safe immediate move and deferred decision frame, but it does not create, review, promote or alter labor sources; it does not change CCNL values, payroll truth, export eligibility, absence entitlement, consultant guardrails, staff attendance truth or planner writes. Compliance/labor topics still remain governed by reviewed/citable source views and competent review gates.

After `N.memory.operational_experience.1`, no governed labor source/schema rules change. The step only adds prompt/runtime reading of already loaded operational experience signals: lived exceptions, missing updates, service rhythm and similar precedents. It does not create memory, write DB rows, promote sources, review labor material, alter CCNL values, affect payroll truth, change export eligibility, infer absence entitlement, modify consultant guardrails, change staff attendance truth or write planner data. Labor/compliance topics remain governed by reviewed/citable source views and competent review gates; silence or missing updates are treated as operational signals to check, not labor facts.

The operational-experience layer has no user-facing voice of its own. It only emits signals for answer shaping; weak analogies must be treated as weak and must not become certain precedents. This does not change governed labor source/schema behavior.

After `N.capabilities.direct_answer.1`, no governed labor source/schema rules change. The step only adds a deterministic self-presentation answer for owner questions about what Nora can do or how she can help, including colloquial short forms such as "dimmi cosa fai", "in cosa mi aiuti", "a cosa servi", "cosa sai fare tu" and "come funzioni". If the same wording contains a concrete operational referent, such as a table, booking, customer, department or current situation, it is treated as an operational question instead of self-presentation. It does not add schema, create memory, write DB rows, promote sources, review labor material, alter CCNL values, affect payroll truth, change export eligibility, infer absence entitlement, modify consultant guardrails, change staff attendance truth or write planner data. Any labor/HACCP/compliance capability remains framed as help to prepare, check or reason unless governed reviewed sources and supported actions are actually available.

After `N.tenant.standards.1`, no governed labor source/schema rules change. The step adds tenant-operating-constitution tables for local restaurant standards, versioned principles, approved revisions and an owner review queue for conflicts between approved standards and lived memory. It does not create, promote, review or alter governed labor sources; it does not change CCNL values, payroll truth, export eligibility, absence entitlement, consultant guardrails, staff attendance truth or planner writes. Local operating standards can guide Nora's restaurant behavior, but they must not become labor/CCNL truth. Nora must not resolve standard-memory conflicts by herself: she can signal the conflict and queue it for the owner, who may confirm the standard, add an exception, update the constitution or dismiss the signal.

After `N.tenant.standards.runtime.1`, no governed labor source/schema rules change. The step only lets runtime Nora read a tenant's published operating constitution as local restaurant standards. It does not create, promote, review or alter governed labor sources; it does not change CCNL values, payroll truth, export eligibility, absence entitlement, consultant guardrails, staff attendance truth, planner writes or source promotion. Published local standards may guide restaurant-operating behavior, but they must not become labor/CCNL truth. If lived memory conflicts with an approved standard, Nora can signal the tension prudently; she must not resolve it herself and must not claim a conflict was queued unless a later writer confirms that action.

After `N.tenant.standards.conflict_audit.1`, no governed labor source/schema rules change. The step only adds a runtime audit for possible tensions between a published local operating constitution and already loaded lived-memory signals. It does not create, promote, review or alter governed labor sources; it does not change CCNL values, payroll truth, export eligibility, absence entitlement, consultant guardrails, staff attendance truth, planner writes, source promotion or labor-source gates. The audit does not write `tenant_operating_constitution_conflicts` and must not be treated as owner resolution. Nora may signal a standard-memory tension prudently, but she must not claim a conflict was queued unless a later confirmed writer actually creates that row.

After `N.labor.context_guard.1`, no governed labor source/schema rules change. The step only adds a stricter runtime guard before labor interview bands and labor-cost fallback answers. Restaurant-operational words such as sala, cucina, cameriere, bar, fascia or responsabile no longer activate labor/CCNL lanes by themselves. Labor lanes require a real labor signal such as CCNL, contract, pay, gross/net, employer cost, hiring, interview, candidate, labor rule, level with hours or a short follow-up to an already active labor question. Operational service requests about tables, customers, tonight's service, station moves, menu or food cost must stay in the restaurant-operational lanes unless they explicitly ask for labor/contract/payroll material. A mixed question such as "Stasera assumo un cameriere, tu cosa faresti?" must not trigger a direct payroll/CCNL answer; it is a service-strategy boundary case, so the labor lane stands down unless the user also asks for money, contract, CCNL level, hours, net pay or employer cost. This does not add schema, promote sources, alter labor values, change export eligibility, affect payroll truth, infer absence entitlement, modify consultant guardrails, change staff attendance truth or write planner data.

After `N.operational.direct_answers.1`, no governed labor source/schema rules change. The step only adds deterministic restaurant-operational direct answers before generic capability and fallback replies. It covers live service decisions such as a nervous table with a delayed waiter, trialing a new floor lead during tonight's shift, customer/table preference tension, menu-degustation planning with margin, and the mixed service/employment question "Stasera assumo un cameriere, tu cosa faresti?". That mixed case remains outside direct payroll/CCNL unless the owner explicitly asks for contract, level CCNL, hours, gross/net pay, payslip or employer cost. The food-cost menu answer may propose a practical menu structure, but it must not invent ingredient costs, margins or final prices without real inputs. This does not add schema, promote sources, alter labor values, change export eligibility, affect payroll truth, infer absence entitlement, modify consultant guardrails, change staff attendance truth or write planner data.

Future `N.domain.current_message_precedence.1` note: this planned domain-inference step must not change governed labor source/schema rules. Its purpose is to make the current user message outweigh the open page/module when the two domains diverge. The page is context, not command. A labor/CCNL answer should still require explicit labor signals such as contract, CCNL, level CCNL, hours, gross/net pay, payslip or employer cost; ordinary restaurant words such as waiter, dining room, bar, shift, service or manager must not become labor truth by themselves. This future step must not add schema, promote sources, alter labor values, change export eligibility, affect payroll truth, infer absence entitlement, modify consultant guardrails, change staff attendance truth or write planner data.

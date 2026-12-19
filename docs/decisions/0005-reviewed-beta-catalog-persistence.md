# ADR-0005 — Persist the reviewed beta catalog

**Status:** Implemented for [CUR-69](https://linear.app/curl-code/issue/CUR-69/import-curated-real-tgincolor-wow-catalog-into-supabase).

Use a private import of the TGIN and Color Wow v2 reference records. A previously approved product becomes visible after the manufacturer confirms the same ordered INCI. Compare punctuation, capitalization, and explicit label translations without reordering ingredients. Store the manufacturer formula code as provenance. A formula change, a provisional review, or unresolved source disagreement keeps the product staged. The import report records the reason. The same payload can be reapplied without duplicating product or evidence records.

The authenticated application reads only approved product rows and the product fields needed by the interface. Service-side ingestion writes the product head and appends provenance and assessment versions in a transaction. Store the original archived ingredient list and formula observations in service-only provenance. Keep the private CSV, generated seed, and scraped evidence outside the repository. CI uses synthetic records to verify database access.

Routine stages describe product use. An ordinary shampoo can fill the cleansing stage with zero FR tags. Only the screened, supported v2 tags enter the existing evaluator. The current FR definitions stay canonical for that evaluator. Where a prior compatibility hold suppressed matching FRs, the product can enter with its validated stage and an empty FR list.

The Products page reads from the database, and routine evaluation resolves approved real IDs and legacy IDs already saved in user routines. The baseline routine template remains available for demos. Dynamic ranking, updated intake, and saving personalized catalog assignments belong to the subsequent recommendation task.

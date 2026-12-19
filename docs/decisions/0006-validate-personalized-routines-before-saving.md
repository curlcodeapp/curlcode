# ADR-0006 — Validate personalized routines before saving

**Status** Accepted for the private beta, 2026-12-19.

## Decision

Use approved product stages and label compatibility to build candidates. A starter wash routine includes cleansing and one conditioning step, with leave-in and curl definition where supported. The profile keeps length retention distinct from shedding. A shedding goal uses everyday wash care.

The ranking request includes profile categories, eligible product IDs and reason codes. OpenAI can select among those options. The app validates every returned stage, ID and reason code and renders the explanation from the approved stage or FR. Catalog rules rank candidates when the provider is unavailable or the output fails validation. The provider receives no free-form profile notes.

Activation rechecks candidates with the current profile and uses a single transaction under the user's Supabase role. It stores the selected product IDs and reviewable explanation in the existing routine tables. Users explicitly confirm replacing an active routine. An identical activation returns the active routine ID.

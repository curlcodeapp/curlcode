# Alerith knowledge engine — offline enrichment contract

Status: proposed, not runtime-integrated. Use synthetic profiles only. No paid API in production. Free external data providers require verified commercial terms, bounded calls, caching, and fallbacks.

## Five layers for post-assessment insights
1. Individual characteristic: interpret explicit answers, preserve unknowns.
2. Interaction: explain meaningful combinations, including mixed textures and treated lengths.
3. Protective factor: acknowledge a concern explicitly absent; never infer that an unasked or unknown concern is absent.
4. Conflict: resolve competing goals using safety, scalp/fiber condition, style requirements, preferences, and evidence.
5. Strategy: translate priorities into wash, conditioning, styling, maintenance and technique guidance.

## Product reasoning extension
Profile conditions -> reviewed insight rule -> stage-specific FR targets/weights -> approved catalog candidate -> verified INCI and formulation evidence -> whole-routine compatibility -> user-facing explanation. Use the existing src/config/fr-definitions.ts and catalog taxonomy as authoritative; do not redefine IDs. Ingredient presence alone does not establish concentration, deposition, formulation weight, efficacy or heat protection. Label claims and actual evidence must be separately recorded. Preserve existing allergy and eligibility constraints. Unknown products can be used personally with Pending review status, never globally scored/recommended before approval.

## Fragment contract
Each fragment has id, schema_version, layer, conditions (all/any/not with explicit unknown handling), priority, topic, suppresses, source_refs, confidence, review_status, interpretation, stage_actions, fr_targets (existing FR IDs only), ingredient_evidence_requirements, cautions and revision. Store source-backed summaries, not private model chain-of-thought. Only approved/versioned fragments enter runtime; no AI fallback. Select by predicates, apply conflict rules, suppress redundant or contradictory fragments, order by relevance and assemble with deterministic connective language. Missing evidence yields cautious generic guidance, not fabricated specificity.

## Seed cluster
Fine + low porosity + humid + volume + heat finish + explicitly no frizz concern: prioritize FR15 (heat protection), FR27 (volume), FR09 (slip), FR08 (breakage risk management), FR02 (appropriate retention), and conditional FR13 (humidity resistance when relevant). Do not escalate FR14 solely based on humidity; distinguish user-reported frizz absence from unknown. Prefer rinse-off conditioning when it meets needs, lightweight styling and root lift. Avoid blanket claims that low porosity prevents frizz, fine hair requires frequent cleansing, or individual oils/butters establish suitability. Sulfate-free is not surfactant-free. Heat protection requires reviewed product-level support. No diagnosis or promise to reverse damage.

## Offline batch
Generate candidate rules for singles and deliberately selected clusters, not Cartesian products. Input only synthetic profiles, approved FR definitions, evidence excerpts and taxonomy. Ask for structured concise rules, explicit uncertainty, source IDs from supplied evidence only, counterexamples and tests. Reject unknown FRs, invented citations, unsupported ingredient claims, contradictory conditions, and incomplete rules. Review before publishing. Use small pilot and explicit token/output caps; no auto recharge. $4.80 available per owner report; suggested maximum planned spend $4.00, keep $0.80 buffer. No paid requests executed by this change.

## Acceptance checks
- Fine + volume + heat always retains heat protection even when weight-sensitive.
- No frizz concern does not become an active frizz problem solely because humid.
- Unknown porosity remains unknown.
- Scalp oiliness is independent of dry lengths.
- Sulfate-free products may contain cleansing surfactants.
- Product explanations cite verified ingredients, role and supported FRs, not presumed formulation performance.
- Unapproved products excluded from catalog ranking.
- Runtime outputs deterministic and work without OpenAI or Claude keys.

#!/usr/bin/env python3
"""Build a transactional beta import from the private CurlCode CSV and optional official observations."""

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote, urlsplit

BRANDS = {"TGIN": ("TGIN", "tginatural.com"), "Color Wow": ("CW", "colorwowhair.com")}
FR_PATTERN = re.compile(r"FR(?:0[1-9]|1\d|2[0-9])$")
FORMULA_LABEL = re.compile(r"\.\s*F#\s*([0-9]+-[0-9A-Za-z]+)\b", re.I)
BOILERPLATE = re.compile(r"\s+(?:Although we strive|Please (?:refer|check) to the (?:product |packaging )?label|This ingredient list reflects)\b", re.I)
CONTAMINATION = re.compile(
    r"(?i)https?://|<[/a-zA-Z]|\\u003c|\b(?:key ingredients?|ingredients include|add to cart|"
    r"although we strive|we do not warrant|f#\s*\d+|choose a size|customer reviews?|"
    r"shows on packaging|please refer|product descriptions|proprietary complex that)\b"
)
BUNDLE = re.compile(r"\b(bundle|gift set|duo kit|trio kit|discovery set|system kit|value pack)\b", re.I)
# These are translations of the same declaration, confirmed on the relevant product labels.
LABEL_EQUIVALENTS = {
    "water": "water", "aqua": "water", "eau": "water",
    "wateraqua": "water", "aquawater": "water", "wateraquaeau": "water",
    "aquawatereau": "water", "watereauaqua": "water", "eauaquawater": "water",
    "honeymel": "honeymel", "honeymelmiel": "honeymel",
    "saccharumofficinarumsugarcaneextractextraitdecannesucre": "saccharumofficinarumsugarcaneextract",
    "saccharumofficinarumsugarcaneextractextraitdecanneasucre": "saccharumofficinarumsugarcaneextract",
}
APP_TYPES = {
    "shampoo": "shampoo", "clarifying_shampoo": "shampoo", "scalp_shampoo": "shampoo",
    "chelating_shampoo": "shampoo", "toning_shampoo": "shampoo", "co_wash": "shampoo",
    "dry_shampoo": "styler", "cleansing_bar": "shampoo",
    "rinse_out_conditioner": "conditioner", "deep_conditioner": "deep_conditioner",
    "hair_mask": "deep_conditioner", "leave_in_conditioner": "leave_in",
    "detangling_leave_in": "leave_in", "leave_in_treatment": "leave_in",
    "heat_protectant": "heat_protectant", "protein_treatment": "protein_treatment",
    "hair_or_scalp_oil": "oil", "hair_serum": "oil",
}
LIST_FIELDS = (
    "ingredients", "sources", "supported_fr", "qualified_fr", "pending_fr",
    "functional_evidence", "routine_capabilities", "compatibility", "review_flags",
)
OBJECT_FIELDS = ("formula", "routine", "recommendation_eligibility")


def canonical_path(url, brand):
    if not isinstance(url, str):
        return None
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc.removeprefix("www.") != BRANDS[brand][1]:
        return None
    match = re.search(r"/products/([^/]+)/?$", unquote(parts.path))
    return match[1].casefold() if match else None


def normalize_token(value):
    ascii_value = unicodedata.normalize("NFKD", value).casefold()
    key = re.sub(r"[^a-z0-9]", "", ascii_value)
    return LABEL_EQUIVALENTS.get(key, key)


def ordered_key(ingredients):
    return tuple(map(normalize_token, ingredients))


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def valid_ingredients(parts):
    return (
        isinstance(parts, list) and 1 <= len(parts) <= 110 and all(
            isinstance(part, str) and 1 < len(part.strip()) <= 210
            and re.search(r"[A-Za-z]", part) and not CONTAMINATION.search(part)
            and "…" not in part and "..." not in part for part in parts
        )
    )


def cleaned_observation(parts):
    result = []
    formula_id = None
    for part in parts:
        label = FORMULA_LABEL.search(part)
        boilerplate = BOILERPLATE.search(part)
        if label or boilerplate:
            marker = min(match.start() for match in (label, boilerplate) if match)
            ingredient = part[:marker].rstrip(" .")
            if ingredient:
                result.append(ingredient)
            formula_id = label.group(1).upper() if label else None
            break
        result.append(part)
    if not valid_ingredients(result):
        return None
    return result, formula_id


def catalog_rows(path):
    with open(path, newline="", encoding="utf-8-sig") as file:
        for row in csv.DictReader(file):
            if row["brand"] not in BRANDS:
                continue
            for field in LIST_FIELDS + OBJECT_FIELDS:
                row[field] = json.loads(row[field])
            yield row


def observations(path):
    if not path:
        return
    for item in sorted(path.glob("*.raw.json")):
        row = json.loads(item.read_bytes())
        if row.get("brand") not in BRANDS or row.get("source_kind") != "manufacturer":
            continue
        if row.get("http_status") != 200 or row.get("error") or not row.get("structured_product"):
            continue
        original_path = canonical_path(row.get("url"), row["brand"])
        effective = row.get("canonical_url") or row.get("effective_url")
        if not original_path or not canonical_path(effective, row["brand"]):
            continue
        if BUNDLE.search(row.get("name", "")) or not re.fullmatch(r"[a-f0-9]{64}", row.get("body_sha256", "")):
            continue
        try:
            datetime.fromisoformat(row["retrieved_at"])
        except (KeyError, ValueError):
            continue
        for formula in row.get("formulas", []):
            result = cleaned_observation(formula["ingredients"])
            if result:
                inci, label = result
                yield (row["brand"], original_path), {
                    "source_url": effective,
                    "ingredients": inci,
                    "manufacturer_formula_id": label,
                    "retrieved_at": row["retrieved_at"],
                    "body_sha256": row["body_sha256"],
                    "method": formula["method"],
                    "description": row.get("description"),
                    "directions": row.get("directions"),
                }


def stages_for(row):
    subtype = row["subtype"]
    capabilities = set(row["routine_capabilities"])
    tags = set(row["recommendation_eligibility"]["provisional_mvp_fr_ids"])
    if subtype in {"shampoo", "toning_shampoo", "scalp_shampoo", "co_wash", "cleansing_bar"}:
        return ["cleanse"]
    if subtype in {"clarifying_shampoo", "chelating_shampoo"}:
        return ["clarify"]
    if subtype == "mineral_remover":
        return ["pre_poo"]
    if subtype in {"deep_conditioner", "hair_mask"}:
        return ["deep_condition"]
    if subtype == "rinse_out_conditioner":
        return ["condition"]
    if subtype in {"leave_in_conditioner", "leave_in_treatment", "detangling_leave_in"}:
        return ["leave_in", "detangle"] if "FR09" in tags else ["leave_in"]
    if subtype == "pre_wash_treatment":
        return ["pre_poo", "detangle"] if "FR09" in tags else ["pre_poo"]
    if subtype == "refresh_spray" or "style_refresh" in capabilities:
        return ["refresh"]
    if subtype in {"styling_gel", "foam_or_mousse", "curl_cream", "styling_cream"} and (
        tags & {"FR11", "FR12"}
    ):
        return ["define"]
    if subtype == "hair_or_scalp_oil" and "FR02" in tags and row["routine"]["application_target"] == "hair_lengths":
        return ["seal"]
    # Leave heat and protein stages out until canonical performance conditions are verified.
    return []


def resolve_rows(rows, live):
    related = {}
    for row in rows:
        path = canonical_path(row["source_url"], row["brand"])
        if path:
            related.setdefault((row["brand"], path), []).append(row)
    seen = set()
    for row in rows:
        brand, product_id = row["brand"], row["id"]
        prefix, _ = BRANDS[brand]
        if not re.fullmatch(prefix + r"-\d+", product_id):
            continue
        if product_id in seen:
            raise ValueError(f"Duplicate prior product ID {product_id}")
        seen.add(product_id)
        if row["review_status"] not in {"approved", "approved_provisional"}:
            continue
        path = canonical_path(row["source_url"], brand)
        parts = row["ingredients"]
        if not path or not row["name"].strip() or BUNDLE.search(row["name"]) or not valid_ingredients(parts):
            yield None, {"id": product_id, "brand": brand, "name": row["name"], "state": "excluded",
                         "reason": "intake_integrity"}
            continue
        key = (brand, path)
        reviewed_key = ordered_key(parts)
        fresh = {ordered_key(candidate["ingredients"]): candidate for candidate in live.get(key, [])}
        match = fresh.get(reviewed_key)
        reasons = []
        if row["review_status"] != "approved":
            reasons.append("provisional_review")
        if not match:
            reasons.append("manufacturer_formula_differs" if fresh else "manufacturer_formula_unverified")
        if len(fresh) > 1:
            reasons.append("multiple_manufacturer_formulas")
        conflict = row["formula"].get("formula_conflict_status")
        if conflict == "unresolved_same_market_version":
            # The prior crawl sometimes included a formula code and page footer as ingredients.
            # Resolve only when every same-market source candidate matches after stripping that footer.
            alternatives = []
            for other in related.get(key, []):
                if other["id"] != product_id and other["source_kind"] in {"manufacturer", "retailer"}:
                    cleaned = cleaned_observation(other["ingredients"])
                    alternatives.append(ordered_key(cleaned[0]) if cleaned else None)
            if not (match and alternatives and all(x == reviewed_key for x in alternatives)):
                reasons.append("unresolved_formula_conflict")
        recommended_fr = sorted(set(row["recommendation_eligibility"]["provisional_mvp_fr_ids"])
                                & set(row["supported_fr"]))
        if conflict == "unresolved_same_market_version" and not reasons:
            # The export suppressed all FRs when it detected the conflict, so begin with the role only.
            recommended_fr = []
        if not all(FR_PATTERN.fullmatch(fr) for fr in recommended_fr):
            raise ValueError(f"Unexpected FR identifier in {product_id}")
        state = "approved" if not reasons else "staged"
        selected = match or {"source_url": row["source_url"], "ingredients": parts}
        provenance = {**selected, "archive_source_url": row["source_url"],
                      "archive_ingredient_list": parts, "archive_observations": row["sources"],
                      "archive_description": row.get("description"), "archive_directions": row.get("directions"),
                      "observed_manufacturer_formulas": list(fresh.values()), "catalog_review_state": row["review_status"]}
        # Version by stable evidence, not by the time or hash of a repeated page capture.
        source_hash = digest({
            "formula": reviewed_key, "manufacturer_formulas": sorted(fresh),
            "source_url": selected["source_url"], "manufacturer_formula_id": selected.get("manufacturer_formula_id"),
            "catalog_review_state": row["review_status"], "release_holds": reasons,
            "supported_fr": row["supported_fr"], "qualified_fr": row["qualified_fr"],
            "pending_fr": row["pending_fr"], "routine": row["routine"], "scope": "cur-69-catalog-v1",
            "description": selected.get("description") or row.get("description"),
            "directions": selected.get("directions") or row.get("directions"),
        })
        item = {
            "id": product_id, "brand": brand, "name": row["name"],
            "product_type": APP_TYPES.get(row["subtype"], "styler" if row["type"] == "styler" else "treatment"),
            "subtype": row["subtype"], "source_url": selected["source_url"],
            "ingredients": selected["ingredients"], "formula_fingerprint": digest(reviewed_key),
            "stages": stages_for(row), "fr_ids": recommended_fr if state == "approved" else [],
            "review_state": state, "source_hash": source_hash, "provenance": provenance,
            "assessment": {"original_review_status": row["review_status"], "supported_fr": row["supported_fr"],
                           "qualified_fr": row["qualified_fr"], "pending_fr": row["pending_fr"],
                           "routine": row["routine"], "routine_capabilities": row["routine_capabilities"],
                           "functional_evidence": row["functional_evidence"], "release_holds": reasons,
                           "compatibility": row["compatibility"]},
        }
        yield item, {"id": product_id, "brand": brand, "name": row["name"], "state": state,
                     "reasons": reasons, "stages": item["stages"], "fr_ids": item["fr_ids"]}


def import_sql(records):
    # A hex-encoded JSON value keeps source punctuation out of the SQL syntax.
    payload = json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode().hex()
    return f"""begin;
create temporary table curlcode_catalog_import on commit drop as
select * from jsonb_to_recordset(convert_from(decode('{payload}', 'hex'), 'UTF8')::jsonb) as product(
  id text, brand text, name text, product_type text, subtype text, source_url text,
  ingredients text[], formula_fingerprint text, stages text[], fr_ids text[],
  review_state text, source_hash text, provenance jsonb, assessment jsonb
);
insert into public.catalog_products as current_product
  (id, brand, name, product_type, subtype, source_url, ingredients, formula_fingerprint, stages, fr_ids, review_state)
select id, brand, name, product_type, subtype, source_url, ingredients, formula_fingerprint, stages, fr_ids, review_state
from curlcode_catalog_import
on conflict (id) do update set
  brand=excluded.brand, name=excluded.name, product_type=excluded.product_type, subtype=excluded.subtype,
  source_url=excluded.source_url, ingredients=excluded.ingredients, formula_fingerprint=excluded.formula_fingerprint,
  stages=excluded.stages, fr_ids=excluded.fr_ids, review_state=excluded.review_state, updated_at=now()
where (current_product.brand, current_product.name, current_product.product_type, current_product.subtype,
       current_product.source_url, current_product.ingredients, current_product.formula_fingerprint,
       current_product.stages, current_product.fr_ids, current_product.review_state)
   is distinct from (excluded.brand, excluded.name, excluded.product_type, excluded.subtype,
       excluded.source_url, excluded.ingredients, excluded.formula_fingerprint,
       excluded.stages, excluded.fr_ids, excluded.review_state);
insert into public.catalog_product_sources
  (product_id, source_hash, formula_fingerprint, source_url, ingredients, provenance)
select id, source_hash, formula_fingerprint, source_url, ingredients, provenance
from curlcode_catalog_import
on conflict (product_id, source_hash) do nothing;
insert into public.catalog_assessment_versions
  (product_id, source_hash, assessment_origin, prompt_version, model_version, fr_version, assessment)
select id, source_hash, 'reviewed_reference', 'csv-intake-v1', 'human-reference', '2.0-draft', assessment
from curlcode_catalog_import
on conflict do nothing;
commit;
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("--observations", type=Path)
    parser.add_argument("--sql-out", type=Path, required=True)
    parser.add_argument("--report-out", type=Path, required=True)
    args = parser.parse_args()
    live = {}
    for key, candidate in observations(args.observations):
        live.setdefault(key, []).append(candidate)
    records, report = [], []
    for record, entry in resolve_rows(list(catalog_rows(args.catalog)), live):
        if record:
            records.append(record)
        report.append(entry)
    if not records:
        raise SystemExit("No in-scope reviewed products found.")
    args.sql_out.write_text(import_sql(records), encoding="utf-8")
    args.report_out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(records)} prepared, {sum(x['review_state'] == 'approved' for x in records)} approved to read")


if __name__ == "__main__":
    main()

"""
Core metallurgy evaluation, transparent ChargeMix calculations, summary builder,
and WhatsApp sandbox/wa.me metadata helpers.
"""

from __future__ import annotations

import re
from datetime import timedelta
from urllib.parse import quote

from django.conf import settings
from django.utils import timezone

from .constants import ADDITIVE_CONFIG, ELEMENT_META, GRADE_SPECS, TARGET_MARGIN_PCT
from .models import HeatBatch


def evaluate_heat(heat: HeatBatch) -> tuple[str, list[dict]]:
    """
    Evaluate a HeatBatch's SpectrometerReading against its target_grade specs.
    Returns (status, element_checks).
    """
    specs = GRADE_SPECS.get(heat.target_grade)
    reading = getattr(heat, "reading", None)
    checks: list[dict] = []

    if not specs or reading is None:
        return HeatBatch.STATUS_NEEDS_ADDITION, checks

    all_pass = True
    for meta in ELEMENT_META:
        key = meta["key"]
        actual = round(float(getattr(reading, key, 0.0)), 4)
        bounds = specs[key]
        min_val = bounds["min"]
        max_val = bounds["max"]

        if actual < min_val:
            el_status = "LOW"
            diff = round(actual - min_val, 4)
            all_pass = False
        elif actual > max_val:
            el_status = "HIGH"
            diff = round(actual - max_val, 4)
            all_pass = False
        else:
            el_status = "PASS"
            diff = 0.0

        checks.append(
            {
                "key": key,
                "label": meta["label"],
                "unit": meta["unit"],
                "actual": actual,
                "min": min_val,
                "max": max_val,
                "status": el_status,
                "diff": diff,
            }
        )

    overall_status = HeatBatch.STATUS_PASS if all_pass else HeatBatch.STATUS_NEEDS_ADDITION
    return overall_status, checks


def get_heat_status_label(heat: HeatBatch, checks: list[dict] | None = None) -> str:
    """
    Return a human-readable status label:
    - "Pass" when all elements are in spec
    - "Needs correction" when any element is ABOVE max (e.g. high sulphur)
    - "Needs addition" when elements are below min
    """
    if checks is None:
        _, checks = evaluate_heat(heat)
    if heat.status == HeatBatch.STATUS_PASS:
        return "Pass"
    if any(c.get("status") == "HIGH" for c in checks):
        return "Needs correction"
    return "Needs addition"


def compute_rule_based_mix(heat: HeatBatch) -> dict:
    """
    Deterministic, interview-transparent Python ChargeMix calculation.
    Applies: dosage_kg = pure_element_kg / (purity * recovery)
    """
    _, checks = evaluate_heat(heat)
    melt_kg = round(max(float(heat.tonnage or 0.0), 0.1) * 1000.0, 2)
    additions: list[dict] = []
    total_cost = 0.0

    for check in checks:
        key = check["key"]
        el_status = check["status"]
        if el_status == "PASS":
            continue

        cfg = ADDITIVE_CONFIG[key]
        purity = float(cfg["purity"])
        recovery = float(cfg["recovery"])
        denom = purity * recovery
        rate = float(cfg["rate_inr_per_kg"])
        rate_note = cfg["rate_note"]
        assumption_note = cfg["assumption_note"]

        if el_status == "LOW":
            actual = float(check["actual"])
            min_val = float(check["min"])
            max_val = float(check["max"])
            margin = float(TARGET_MARGIN_PCT.get(key, 0.0))
            aim_val = round(min(min_val + margin, max(min_val, max_val - 0.02)), 4)

            deficit_min_pct = round(max(min_val - actual, 0.0), 4)
            pure_min_kg = round((deficit_min_pct / 100.0) * melt_kg, 4)
            dosage_at_min_kg = round(pure_min_kg / denom, 2)

            deficit_aim_pct = round(max(aim_val - actual, 0.0), 4)
            pure_aim_kg = round((deficit_aim_pct / 100.0) * melt_kg, 4)
            dosage_at_aim_kg = round(pure_aim_kg / denom, 2)

            qty_kg = dosage_at_aim_kg
            cost = round(qty_kg * rate, 2)
            total_cost += cost

            formula = (
                f"{pure_aim_kg:.2f} kg / ({purity:.2f} purity × {recovery:.2f} recovery) "
                f"= {qty_kg:.2f} kg (min spec {min_val:.2f}% = {dosage_at_min_kg:.2f} kg)"
            )

            additions.append(
                {
                    "material": cfg["material"],
                    "quantity_kg": qty_kg,
                    "estimated_cost_inr": cost,
                    "reason": (
                        f"{check['label']} is {actual}% (min {min_val}%, aiming {aim_val}% "
                        f"with +{margin:.2f}% safety margin). {assumption_note}"
                    ),
                    "calculation_breakdown": {
                        "element": check["label"],
                        "element_key": key,
                        "actual_pct": actual,
                        "target_min_pct": min_val,
                        "target_aim_pct": aim_val,
                        "deficit_pct": deficit_aim_pct,
                        "melt_kg": melt_kg,
                        "pure_element_kg": round(pure_aim_kg, 2),
                        "reagent_purity": purity,
                        "assumed_recovery": recovery,
                        "formula": formula,
                        "dosage_at_min_kg": dosage_at_min_kg,
                        "final_kg": qty_kg,
                        "est_rate_inr_per_kg": rate,
                        "rate_note": rate_note,
                        "est_cost_inr": cost,
                        "assumption_note": assumption_note,
                    },
                }
            )
        else:
            actual = float(check["actual"])
            max_val = float(check["max"])
            excess_pct = round(max(actual - max_val, 0.0), 4)
            pure_excess_kg = round((excess_pct / 100.0) * melt_kg, 4)

            if key == "sulphur_pct":
                # CaC2 stoichiometric factor ~2.0 kg CaC2 per 1.0 kg S, divided by (purity * recovery)
                stoich_cac2_kg = round(pure_excess_kg * 2.0, 4)
                qty_kg = round(max(stoich_cac2_kg / denom, 1.0), 2)
                material = cfg["material"]
                formula = (
                    f"({pure_excess_kg:.3f} kg S × 2.0 CaC2 factor) / "
                    f"({purity:.2f} purity × {recovery:.2f} utilization) = {qty_kg:.2f} kg"
                )
            else:
                # Dilution estimate using low-alloy / low-P scrap
                dilution_ratio = min(excess_pct / max(actual, 0.01), 0.35)
                qty_kg = round(max((melt_kg * dilution_ratio) / denom, 5.0), 2)
                material = cfg["material"]
                formula = (
                    f"({melt_kg:.0f} kg × {dilution_ratio:.3f} dilution ratio) / "
                    f"({purity:.2f} purity × {recovery:.2f} efficiency) = {qty_kg:.2f} kg"
                )

            cost = round(qty_kg * rate, 2)
            total_cost += cost

            additions.append(
                {
                    "material": material,
                    "quantity_kg": qty_kg,
                    "estimated_cost_inr": cost,
                    "reason": (
                        f"{check['label']} is above max at {actual}% (max {max_val}%, "
                        f"excess {excess_pct:.3f}%). {assumption_note}"
                    ),
                    "calculation_breakdown": {
                        "element": check["label"],
                        "element_key": key,
                        "actual_pct": actual,
                        "target_min_pct": check["min"],
                        "target_aim_pct": max_val,
                        "deficit_pct": excess_pct,
                        "melt_kg": melt_kg,
                        "pure_element_kg": round(pure_excess_kg, 3),
                        "reagent_purity": purity,
                        "assumed_recovery": recovery,
                        "formula": formula,
                        "dosage_at_min_kg": qty_kg,
                        "final_kg": qty_kg,
                        "est_rate_inr_per_kg": rate,
                        "rate_note": rate_note,
                        "est_cost_inr": cost,
                        "assumption_note": assumption_note,
                    },
                }
            )

    total_cost = round(total_cost, 2)
    if not additions:
        return {
            "summary": f"Heat {heat.heat_id} is within {heat.target_grade} specification. No trim additions required.",
            "additions": [],
            "total_estimated_cost_inr": 0.0,
            "expected_result": "Ready for tapping and pouring.",
            "source": "fallback",
        }

    top_items = ", ".join(f"{a['quantity_kg']} kg {a['material']}" for a in additions[:3])
    return {
        "summary": f"Recommended correction for {heat.heat_id} ({heat.target_grade}): {top_items}.",
        "additions": additions,
        "total_estimated_cost_inr": total_cost,
        "expected_result": f"Brings all elements into {heat.target_grade} specification before tapping.",
        "source": "fallback",
    }


def _compact_issue_and_fix(heat: HeatBatch) -> tuple[str, str]:
    """Return a concise (issue_summary, suggested_fix) pair for a flagged heat."""
    _, checks = evaluate_heat(heat)
    issues = [
        f"{c['label'].split(' ')[0]} {c['status']} ({c['actual']}% vs {c['min']}-{c['max']}%)"
        for c in checks
        if c["status"] != "PASS"
    ]
    issue_summary = "; ".join(issues) if issues else "Out of specification"

    ai_data = heat.ai_suggestion
    if isinstance(ai_data, dict) and ai_data.get("additions"):
        first_adds = [
            f"{a.get('quantity_kg')} kg {a.get('material')}"
            for a in ai_data["additions"][:2]
        ]
        suggested_fix = ", ".join(first_adds)
    else:
        fallback = compute_rule_based_mix(heat)
        if fallback["additions"]:
            suggested_fix = ", ".join(
                f"{a['quantity_kg']} kg {a['material']}" for a in fallback["additions"][:2]
            )
        else:
            suggested_fix = "Re-check spectrometer sample"

    return issue_summary, suggested_fix


def build_summary_data(factory, scope: str = "today") -> dict:
    """
    Single source of truth for Summary Preview, Summary PDF, and WhatsApp Summary.
    """
    scope = (scope or "today").strip().lower()
    if scope not in {"today", "7d", "all"}:
        scope = "today"

    now_local = timezone.localtime(timezone.now())
    today_date = now_local.date()

    qs = factory.heats.select_related("reading").order_by("-created_at", "-id")
    all_factory_heats_count = qs.count()

    if scope == "today":
        heats = [h for h in qs if timezone.localtime(h.created_at).date() == today_date]
        label = "Today's Shift Summary"
        date_range = today_date.strftime("%d %b %Y")
    elif scope == "7d":
        start_date = today_date - timedelta(days=6)
        heats = [
            h
            for h in qs
            if start_date <= timezone.localtime(h.created_at).date() <= today_date
        ]
        label = "Last 7 Days Summary"
        date_range = f"{start_date.strftime('%d %b')} - {today_date.strftime('%d %b %Y')}"
    else:
        heats = list(qs)
        label = "All-Time Production Summary"
        if heats:
            oldest = timezone.localtime(heats[-1].created_at).date().strftime("%d %b %Y")
            newest = timezone.localtime(heats[0].created_at).date().strftime("%d %b %Y")
            date_range = f"{oldest} - {newest}"
        else:
            date_range = "No heats recorded"

    total_heats = len(heats)
    pass_count = sum(1 for h in heats if h.status == HeatBatch.STATUS_PASS)
    needs_addition_count = total_heats - pass_count
    pass_rate_pct = round((pass_count / total_heats) * 100, 1) if total_heats else 0.0

    total_energy = sum(float(h.energy_kwh or 0.0) for h in heats)
    total_tonnage = sum(float(h.tonnage or 0.0) for h in heats)
    avg_energy_kwh_per_ton = (
        round(total_energy / total_tonnage, 1) if total_tonnage > 0 else 0.0
    )

    flagged_heats: list[dict] = []
    compact_rows: list[dict] = []

    for h in heats:
        local_dt = timezone.localtime(h.created_at)
        _, checks = evaluate_heat(h)
        status_label = get_heat_status_label(h, checks)
        compact_rows.append(
            {
                "id": h.id,
                "heat_id": h.heat_id,
                "furnace_name": h.furnace_name,
                "target_grade": h.target_grade,
                "status": h.status,
                "status_label": status_label,
                "energy_kwh": round(float(h.energy_kwh), 1),
                "tonnage": round(float(h.tonnage), 2),
                "energy_per_ton": h.energy_per_ton,
                "created_at": local_dt.isoformat(),
                "created_label": local_dt.strftime("%d %b %Y, %I:%M %p IST"),
            }
        )
        if h.status == HeatBatch.STATUS_NEEDS_ADDITION:
            issue_summary, suggested_fix = _compact_issue_and_fix(h)
            flagged_heats.append(
                {
                    "heat_id": h.heat_id,
                    "furnace_name": h.furnace_name,
                    "target_grade": h.target_grade,
                    "status_label": status_label,
                    "issue_summary": issue_summary,
                    "suggested_fix": suggested_fix,
                }
            )

    lines = [
        f"*{factory.name} — LohaGuru {label}*",
        f"Period: {date_range}",
        "",
        f"*Total Heats:* {total_heats}",
        f"*PASS:* {pass_count} ({pass_rate_pct}%)",
        f"*NEEDS ACTION:* {needs_addition_count}",
        f"*Avg Energy:* {avg_energy_kwh_per_ton} kWh/T",
    ]

    if total_heats == 0:
        lines.extend(["", "No heats logged for this period yet."])
    elif flagged_heats:
        lines.extend(["", "*Flagged Heats & Quick Fix:*"])
        for item in flagged_heats[:5]:
            lines.append(
                f"• *{item['heat_id']}* ({item['furnace_name']}): {item['issue_summary']} -> {item['suggested_fix']}"
            )
        if len(flagged_heats) > 5:
            lines.append(f"...and {len(flagged_heats) - 5} more flagged heats.")
    else:
        lines.extend(["", "All heats in this period passed specification."])

    whatsapp_text = "\n".join(lines)
    whatsapp_share_url = f"https://wa.me/?text={quote(whatsapp_text)}"

    return {
        "scope": scope,
        "label": label,
        "date_range": date_range,
        "total_heats": total_heats,
        "all_factory_heats_count": all_factory_heats_count,
        "pass_count": pass_count,
        "needs_addition_count": needs_addition_count,
        "pass_rate_pct": pass_rate_pct,
        "avg_energy_kwh_per_ton": avg_energy_kwh_per_ton,
        "flagged_heats": flagged_heats,
        "heats": compact_rows,
        "whatsapp_text": whatsapp_text,
        "whatsapp_share_url": whatsapp_share_url,
    }


def get_whatsapp_sandbox_meta() -> dict:
    """Return Twilio WhatsApp Sandbox configuration & click-to-join URL."""
    sandbox_configured = bool(
        settings.TWILIO_ACCOUNT_SID
        and settings.TWILIO_AUTH_TOKEN
        and settings.TWILIO_WHATSAPP_FROM
    )
    sandbox_number = settings.TWILIO_SANDBOX_NUMBER or "+14155238886"
    join_text = (settings.TWILIO_SANDBOX_JOIN_CODE or "").strip()

    digits_only = re.sub(r"\D", "", sandbox_number)
    if join_text and digits_only:
        sandbox_join_url = f"https://wa.me/{digits_only}?text={quote(join_text)}"
    else:
        sandbox_join_url = ""

    return {
        "sandbox_configured": sandbox_configured,
        "whatsapp_mode": "twilio" if sandbox_configured else "wa_me_dry_run",
        "sandbox_number": sandbox_number,
        "sandbox_join_text": join_text,
        "sandbox_join_url": sandbox_join_url,
    }

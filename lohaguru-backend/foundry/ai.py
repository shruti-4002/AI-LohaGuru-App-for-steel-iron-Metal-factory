"""
Gemini Interactions API integrations for ChargeMix optimization and LohaGuru Copilot,
with transparent logging and deterministic Python fallbacks.
"""

from __future__ import annotations

import json
import logging
import re

from django.conf import settings
from django.utils import timezone
from google import genai

from .constants import GRADE_SPECS
from .models import HeatBatch
from .services import build_summary_data, compute_rule_based_mix, evaluate_heat

logger = logging.getLogger(__name__)

CHARGEMIX_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "additions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "material": {"type": "string"},
                    "quantity_kg": {"type": "number"},
                    "estimated_cost_inr": {"type": "number"},
                    "reason": {"type": "string"},
                },
                "required": ["material", "quantity_kg", "estimated_cost_inr", "reason"],
            },
        },
        "total_estimated_cost_inr": {"type": "number"},
        "expected_result": {"type": "string"},
    },
    "required": ["summary", "additions", "total_estimated_cost_inr", "expected_result"],
}

GREETING_RE = re.compile(
    r"^\s*(hi|hello|hey|namaste|good\s*(morning|afternoon|evening)|how\s+are\s+you)\b[!?. ]*$",
    re.IGNORECASE,
)


def _get_genai_client():
    api_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip()
    if not api_key:
        return None
    return genai.Client(api_key=api_key)


def _safe_exc_summary(exc: Exception) -> str:
    """Return HTTP status + exception message without ever exposing secrets."""
    status_code = getattr(exc, "status_code", None) or getattr(exc, "code", None)
    msg = str(exc)
    if status_code:
        return f"HTTP {status_code}: {msg}"
    return f"{type(exc).__name__}: {msg}"


def ping_gemini() -> tuple[str, str]:
    """
    Lightweight live ping to Gemini Interactions API.
    Returns (status_flag, detail) where status_flag is 'ok' or 'error'.
    """
    client = _get_genai_client()
    if client is None:
        return "not_configured", "GEMINI_API_KEY is not set."

    try:
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            input="Reply with the single word OK.",
            store=False,
        )
        text = (interaction.output_text or "").strip()
        if text:
            return "ok", f"Connected ({settings.GEMINI_MODEL})"
        return "error", "Empty response from Gemini API."
    except Exception as exc:
        err_detail = _safe_exc_summary(exc)
        logger.error("Gemini live ping failed: %s", err_detail)
        return "error", err_detail


def optimize_heat_with_ai(heat: HeatBatch) -> dict:
    """
    Compute Python metallurgical deficit first, then refine via Gemini Interactions API.
    Always returns the exact ChargeMix JSON schema with source='gemini' or 'fallback',
    and preserves transparent `calculation_breakdown` on additions.
    """
    fallback = compute_rule_based_mix(heat)
    _, checks = evaluate_heat(heat)

    client = _get_genai_client()
    if client is None:
        return fallback

    specs = GRADE_SPECS.get(heat.target_grade, {})
    system_instruction = (
        "You are LohaGuru AI, a senior Indian induction-furnace metallurgist. "
        "Given a heat batch's spectrometer chemistry, target grade limits, melt tonnage, "
        "and baseline Python shortfall calculation (which already accounts for reagent purity, "
        "furnace recovery, and safety aim margin), return concise, practical ChargeMix "
        "correction recommendations in INR (₹). Keep quantities aligned with the baseline calculation."
    )
    prompt_payload = {
        "heat_id": heat.heat_id,
        "furnace_name": heat.furnace_name,
        "target_grade": heat.target_grade,
        "tonnage": heat.tonnage,
        "energy_kwh": heat.energy_kwh,
        "target_specs_pct": specs,
        "element_checks": checks,
        "baseline_calculation": fallback,
    }

    try:
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            system_instruction=system_instruction,
            input=json.dumps(prompt_payload),
            store=False,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": CHARGEMIX_SCHEMA,
            },
        )
        raw_text = (interaction.output_text or "").strip()
        parsed = json.loads(raw_text)
        if not isinstance(parsed, dict) or "additions" not in parsed:
            return fallback

        fallback_additions = fallback.get("additions", [])
        ai_additions = (
            parsed.get("additions")
            if isinstance(parsed.get("additions"), list)
            else fallback_additions
        )

        # Attach transparent calculation_breakdown from deterministic baseline
        enriched_additions = []
        for idx, add in enumerate(ai_additions):
            if not isinstance(add, dict):
                continue
            item = dict(add)
            if idx < len(fallback_additions) and "calculation_breakdown" in fallback_additions[idx]:
                item["calculation_breakdown"] = fallback_additions[idx]["calculation_breakdown"]
            enriched_additions.append(item)

        return {
            "summary": str(parsed.get("summary") or fallback["summary"]),
            "additions": enriched_additions,
            "total_estimated_cost_inr": float(
                parsed.get("total_estimated_cost_inr", fallback["total_estimated_cost_inr"])
            ),
            "expected_result": str(parsed.get("expected_result") or fallback["expected_result"]),
            "source": "gemini",
        }
    except Exception as exc:
        logger.error(
            "Gemini ChargeMix failed for %s: %s",
            heat.heat_id,
            _safe_exc_summary(exc),
        )
        return fallback


def _default_quick_actions() -> list[dict]:
    return [
        {"label": "Today's Summary", "prompt": "Give me today's shift summary"},
        {"label": "Flagged Heats", "prompt": "Which heats need additions right now?"},
        {"label": "Energy Efficiency", "prompt": "How is our kWh/ton energy trend?"},
    ]


def _copilot_db_fallback(factory, message: str) -> dict:
    """Smart PostgreSQL-backed fallback when Gemini API key is missing or errors."""
    cleaned_msg = (message or "").strip()
    msg_lower = cleaned_msg.lower()

    # 0. Friendly greeting detection (avoid dumping full DB snapshot on "hi"/"hello")
    if GREETING_RE.match(cleaned_msg):
        return {
            "reply": (
                f"Namaste! I'm **LohaGuru AI** for **{factory.name}**.\n"
                "Ask me anything about your melt shop, for example:\n"
                "- \"Give me today's shift summary\"\n"
                "- \"What is the status of HT-112?\"\n"
                "- \"Which heats need correction this week?\""
            ),
            "source": "fallback",
            "quick_actions": _default_quick_actions(),
        }

    today_data = build_summary_data(factory, scope="today")
    week_data = build_summary_data(factory, scope="7d")

    # 1. Check for specific Heat ID mention (e.g. HT-112)
    match = re.search(r"\b([A-Za-z]{1,6}-\d{1,6})\b", cleaned_msg)
    if match:
        target_id = match.group(1).upper()
        heat = (
            factory.heats.select_related("reading")
            .filter(heat_id__iexact=target_id)
            .first()
        )
        if heat:
            status, _ = evaluate_heat(heat)
            r = getattr(heat, "reading", None)
            chem = (
                f"C {r.carbon_pct}%, Si {r.silicon_pct}%, Mn {r.manganese_pct}%, "
                f"S {r.sulphur_pct}%, P {r.phosphorus_pct}%"
                if r
                else "No reading"
            )
            if status == HeatBatch.STATUS_PASS:
                reply = (
                    f"**{heat.heat_id}** ({heat.furnace_name}, {heat.target_grade}) is **PASS**.\n"
                    f"- Chemistry: {chem}\n"
                    f"- Energy: {heat.energy_kwh} kWh / {heat.tonnage} T ({heat.energy_per_ton} kWh/T)"
                )
            else:
                mix = compute_rule_based_mix(heat)
                adds = ", ".join(
                    f"{a['quantity_kg']} kg {a['material']}" for a in mix["additions"]
                )
                reply = (
                    f"**{heat.heat_id}** ({heat.furnace_name}, {heat.target_grade}) requires action.\n"
                    f"- Chemistry: {chem}\n"
                    f"- Suggested ChargeMix: {adds or 'Review spectrometer reading'} "
                    f"(Est. ₹{mix['total_estimated_cost_inr']})"
                )
            return {
                "reply": reply,
                "source": "fallback",
                "quick_actions": _default_quick_actions(),
            }

    # 2. Flagged / failed heats query
    if any(k in msg_lower for k in ("fail", "flag", "addition", "correction", "issue", "problem", "fix")):
        flagged = week_data["flagged_heats"]
        if not flagged:
            reply = f"Great news — all {week_data['total_heats']} heats in the last 7 days for {factory.name} passed specification."
        else:
            lines = [f"**{len(flagged)} Flagged Heat(s) in Last 7 Days:**"]
            for item in flagged[:5]:
                lines.append(
                    f"- **{item['heat_id']}** ({item['target_grade']}): {item['issue_summary']} -> Fix: {item['suggested_fix']}"
                )
            reply = "\n".join(lines)
        return {
            "reply": reply,
            "source": "fallback",
            "quick_actions": _default_quick_actions(),
        }

    # 3. Energy / kWh query
    if any(k in msg_lower for k in ("energy", "kwh", "power", "efficiency", "trend")):
        reply = (
            f"**Energy Efficiency ({factory.name}):**\n"
            f"- Today's Avg: **{today_data['avg_energy_kwh_per_ton']} kWh/ton** across {today_data['total_heats']} heats.\n"
            f"- 7-Day Avg: **{week_data['avg_energy_kwh_per_ton']} kWh/ton** across {week_data['total_heats']} heats."
        )
        return {
            "reply": reply,
            "source": "fallback",
            "quick_actions": _default_quick_actions(),
        }

    # 4. Default: Today's & 7-day shift summary
    reply = (
        f"**{factory.name} — Live Foundry Snapshot:**\n"
        f"- **Today ({today_data['date_range']}):** {today_data['total_heats']} heats | "
        f"{today_data['pass_count']} PASS | {today_data['needs_addition_count']} Needs Action | "
        f"Avg {today_data['avg_energy_kwh_per_ton']} kWh/T\n"
        f"- **Last 7 Days:** {week_data['total_heats']} heats ({week_data['pass_rate_pct']}% pass rate)\n"
        f"Ask me about any specific Heat ID (e.g. `HT-112`), flagged heats, or energy usage."
    )
    return {
        "reply": reply,
        "source": "fallback",
        "quick_actions": _default_quick_actions(),
    }


def chat_with_copilot(factory, message: str, history: list | None = None) -> dict:
    """
    Answer user questions using live PostgreSQL factory data + Gemini Interactions API.
    Ensures the final turn is always the user's message and avoids unsupported params
    for gemini-3.5-flash-lite.
    """
    client = _get_genai_client()
    if client is None:
        return _copilot_db_fallback(factory, message)

    today_data = build_summary_data(factory, scope="today")
    week_data = build_summary_data(factory, scope="7d")
    recent_heats = list(
        factory.heats.select_related("reading").order_by("-created_at", "-id")[:15]
    )

    heats_context = []
    for h in recent_heats:
        r = getattr(h, "reading", None)
        heats_context.append(
            {
                "heat_id": h.heat_id,
                "furnace": h.furnace_name,
                "grade": h.target_grade,
                "status": h.status,
                "energy_kwh": h.energy_kwh,
                "tonnage": h.tonnage,
                "energy_per_ton": h.energy_per_ton,
                "created_at": timezone.localtime(h.created_at).strftime("%d %b %Y, %I:%M %p IST"),
                "reading": (
                    {
                        "C": r.carbon_pct,
                        "Si": r.silicon_pct,
                        "Mn": r.manganese_pct,
                        "S": r.sulphur_pct,
                        "P": r.phosphorus_pct,
                    }
                    if r
                    else None
                ),
            }
        )

    trimmed_history = (history or [])[-6:]
    history_lines = []
    for turn in trimmed_history:
        if isinstance(turn, dict):
            role = str(turn.get("role", "user")).upper()
            content = str(turn.get("content", "")).strip()
            if content:
                history_lines.append(f"{role}: {content}")

    system_instruction = (
        f"You are LohaGuru AI, a helpful assistant for {factory.name}. "
        "For casual greetings, respond warmly and briefly suggest 2-3 things you can help with. "
        "For foundry questions, answer concisely and accurately using ONLY the live database context provided. "
        "Cite exact Heat IDs, percentages, IST timestamps, and kWh/ton values when relevant. "
        "Do not invent heats or numbers not in the context."
    )

    # Single user-turn input string guarantees the final turn is always a user turn.
    full_input = (
        f"LIVE FOUNDRY CONTEXT:\n"
        f"Today Summary: {json.dumps({k: v for k, v in today_data.items() if k not in {'heats', 'whatsapp_text', 'whatsapp_share_url'}})}\n"
        f"7-Day Summary: {json.dumps({k: v for k, v in week_data.items() if k not in {'heats', 'whatsapp_text', 'whatsapp_share_url'}})}\n"
        f"Recent 15 Heats: {json.dumps(heats_context)}\n\n"
        + ("CONVERSATION HISTORY:\n" + "\n".join(history_lines) + "\n\n" if history_lines else "")
        + f"USER QUESTION:\n{message}"
    )

    try:
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            system_instruction=system_instruction,
            input=full_input,
            store=False,
        )
        reply = (interaction.output_text or "").strip()
        if not reply:
            return _copilot_db_fallback(factory, message)
        return {
            "reply": reply,
            "source": "gemini",
            "quick_actions": _default_quick_actions(),
        }
    except Exception as exc:
        logger.error(
            "Gemini Copilot failed for %s: %s",
            factory.name,
            _safe_exc_summary(exc),
        )
        return _copilot_db_fallback(factory, message)

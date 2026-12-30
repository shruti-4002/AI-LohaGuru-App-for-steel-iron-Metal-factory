"""
Idempotent demo factory & realistic 7-day heat batch seeder.
Used by both `python manage.py seed_demo_data` and `POST /api/auth/demo/`.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta

from django.db import transaction
from django.utils import timezone

from .models import Factory, HeatBatch, SpectrometerReading, SummaryAlertLog, User
from .services import build_summary_data, evaluate_heat

DEMO_FACTORY_NAME = "Demo Steel Foundry"
DEMO_USER_EMAIL = "demo@lohaguru.in"
DEMO_USER_PASSWORD = "DemoFoundry@2026"


def _ist_dt(days_ago: int, hour: int, minute: int, now_local: datetime) -> datetime:
    """
    Build an IST datetime `days_ago` days back, clamped <= `now_local`
    so today's seeded heats always remain on today's local IST date even just after midnight.
    """
    target_date = now_local.date() - timedelta(days=days_ago)
    tz = now_local.tzinfo
    candidate = datetime.combine(target_date, time(hour=hour, minute=minute), tzinfo=tz)
    if days_ago == 0 and candidate > now_local:
        # Clamp within today's date, just before `now_local`
        today_start = datetime.combine(target_date, time(hour=0, minute=1), tzinfo=tz)
        candidate = max(today_start, now_local - timedelta(minutes=15 if hour == 9 else 5))
    return candidate


@transaction.atomic
def ensure_demo_seeded() -> tuple[Factory, User, bool]:
    """
    Idempotently create Demo Steel Foundry, its demo user, 12 heats (HT-101..HT-112),
    and 3 sample SummaryAlertLog entries.
    Returns (factory, user, created_new_heats).
    """
    factory, _ = Factory.objects.get_or_create(
        name=DEMO_FACTORY_NAME,
        defaults={"whatsapp_number": "+919876543210"},
    )

    user, user_created = User.objects.get_or_create(
        email=DEMO_USER_EMAIL,
        defaults={
            "name": "Rajesh Sharma (Demo)",
            "factory": factory,
            "is_demo": True,
        },
    )
    if user_created or not user.is_demo or user.factory_id != factory.id:
        user.factory = factory
        user.is_demo = True
        if user_created:
            user.set_password(DEMO_USER_PASSWORD)
        user.save()

    now_local = timezone.localtime(timezone.now())

    # 12 realistic heats across the last 7 days (HT-101 to HT-112)
    # HT-111 (PASS) and HT-112 (low-carbon SG Iron NEEDS_ADDITION) are strictly today.
    seed_rows = [
        ("HT-101", "Induction Furnace 1", "SG Iron 400/15", 6, 10, 15, 1980.0, 3.2, 3.64, 2.45, 0.24, 0.012, 0.031),
        ("HT-102", "Induction Furnace 2", "Mild Steel Grade A", 6, 15, 40, 2650.0, 4.0, 0.20, 0.25, 0.71, 0.022, 0.025),
        ("HT-103", "Induction Furnace 1", "SG Iron 500/7", 5, 11, 20, 2190.0, 3.4, 3.28, 2.15, 0.44, 0.015, 0.034),
        ("HT-104", "Induction Furnace 3", "SG Iron 400/15", 5, 16, 10, 1890.0, 3.1, 3.69, 2.52, 0.21, 0.011, 0.028),
        ("HT-105", "Induction Furnace 2", "Mild Steel Grade A", 4, 9, 45, 2510.0, 3.8, 0.11, 0.22, 0.68, 0.028, 0.024),
        ("HT-106", "Induction Furnace 1", "SG Iron 500/7", 4, 14, 30, 2110.0, 3.5, 3.58, 2.54, 0.46, 0.014, 0.032),
        ("HT-107", "Induction Furnace 3", "SG Iron 400/15", 3, 11, 5, 1950.0, 3.2, 3.61, 2.38, 0.26, 0.029, 0.033),
        ("HT-108", "Induction Furnace 2", "SG Iron 500/7", 2, 10, 50, 2240.0, 3.6, 3.55, 2.49, 0.48, 0.013, 0.030),
        ("HT-109", "Induction Furnace 1", "Mild Steel Grade A", 2, 16, 20, 2430.0, 3.9, 0.19, 0.24, 0.74, 0.019, 0.022),
        ("HT-110", "Induction Furnace 3", "SG Iron 400/15", 1, 13, 15, 1920.0, 3.3, 3.72, 2.48, 0.22, 0.010, 0.029),
        ("HT-111", "Induction Furnace 1", "SG Iron 500/7", 0, 9, 20, 2080.0, 3.5, 3.59, 2.58, 0.45, 0.012, 0.031),
        ("HT-112", "Induction Furnace 2", "SG Iron 400/15", 0, 11, 45, 2140.0, 3.4, 3.24, 2.42, 0.25, 0.014, 0.032),
    ]

    created_count = 0
    for (
        heat_id,
        furnace_name,
        target_grade,
        days_ago,
        hour,
        minute,
        energy_kwh,
        tonnage,
        c_pct,
        si_pct,
        mn_pct,
        s_pct,
        p_pct,
    ) in seed_rows:
        if HeatBatch.objects.filter(factory=factory, heat_id=heat_id).exists():
            continue

        heat = HeatBatch.objects.create(
            factory=factory,
            heat_id=heat_id,
            furnace_name=furnace_name,
            target_grade=target_grade,
            energy_kwh=energy_kwh,
            tonnage=tonnage,
            is_seeded_demo=True,
            created_at=_ist_dt(days_ago, hour, minute, now_local),
        )
        SpectrometerReading.objects.create(
            heat_batch=heat,
            carbon_pct=c_pct,
            silicon_pct=si_pct,
            manganese_pct=mn_pct,
            sulphur_pct=s_pct,
            phosphorus_pct=p_pct,
        )
        eval_status, _ = evaluate_heat(heat)
        heat.status = eval_status
        heat.save(update_fields=["status"])
        created_count += 1

    # Seed 3 sample SummaryAlertLog entries if none exist
    if not factory.summary_logs.exists():
        summary_today = build_summary_data(factory, scope="today")["whatsapp_text"]
        summary_7d = build_summary_data(factory, scope="7d")["whatsapp_text"]
        SummaryAlertLog.objects.create(
            factory=factory,
            scope=SummaryAlertLog.SCOPE_7D,
            recipient_number="+919876543210",
            summary_text=summary_7d,
            status=SummaryAlertLog.STATUS_SENT,
            provider_note="Delivered to plant head WhatsApp (demo history).",
            sent_at=_ist_dt(2, 18, 30, now_local),
        )
        SummaryAlertLog.objects.create(
            factory=factory,
            scope=SummaryAlertLog.SCOPE_TODAY,
            recipient_number="+919876543210",
            summary_text=summary_today,
            status=SummaryAlertLog.STATUS_MOCKED,
            provider_note="Dry-run preview logged before Twilio sandbox activation.",
            sent_at=_ist_dt(1, 18, 15, now_local),
        )
        SummaryAlertLog.objects.create(
            factory=factory,
            scope=SummaryAlertLog.SCOPE_TODAY,
            recipient_number="+919876543210",
            summary_text=summary_today,
            status=SummaryAlertLog.STATUS_SENT,
            provider_note="Shift summary dispatched cleanly.",
            sent_at=_ist_dt(0, 8, 45, now_local),
        )

    return factory, user, created_count > 0

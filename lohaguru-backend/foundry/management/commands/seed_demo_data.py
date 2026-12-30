"""
Idempotent management command to seed Demo Steel Foundry with 12 realistic heats.
"""

from django.core.management.base import BaseCommand

from foundry.seed_utils import DEMO_USER_EMAIL, ensure_demo_seeded


class Command(BaseCommand):
    help = "Seed Demo Steel Foundry account, 12 heats (HT-101..HT-112), and 3 WhatsApp summary logs."

    def handle(self, *args, **options):
        factory, user, created_new = ensure_demo_seeded()
        heat_count = factory.heats.count()
        log_count = factory.summary_logs.count()
        self.stdout.write(
            self.style.SUCCESS(
                f"Demo ready: '{factory.name}' ({DEMO_USER_EMAIL}) | "
                f"heats={heat_count}, logs={log_count}, newly_seeded={created_new}"
            )
        )

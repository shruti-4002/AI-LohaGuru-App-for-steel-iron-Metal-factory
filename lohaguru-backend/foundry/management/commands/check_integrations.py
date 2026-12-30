"""
Diagnostic management command to verify PostgreSQL, live Gemini API, and WhatsApp mode
without leaking any secrets.
"""

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection

from foundry.ai import ping_gemini
from foundry.services import get_whatsapp_sandbox_meta


class Command(BaseCommand):
    help = "Verify database engine, live Gemini API connectivity, and WhatsApp integration mode."

    def handle(self, *args, **options):
        # 1. Database check
        engine = settings.DATABASES["default"]["ENGINE"]
        db_kind = "postgresql" if "postgresql" in engine else "sqlite"
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1;")
        self.stdout.write(self.style.SUCCESS(f"Database: {db_kind} (connection ok)"))

        # 2. Gemini live ping
        g_status, g_detail = ping_gemini()
        if g_status == "ok":
            self.stdout.write(self.style.SUCCESS(f"Gemini: ok — {g_detail}"))
        else:
            self.stdout.write(self.style.WARNING(f"Gemini: {g_status} — {g_detail}"))

        # 3. WhatsApp mode
        wa_meta = get_whatsapp_sandbox_meta()
        self.stdout.write(self.style.SUCCESS(f"WhatsApp mode: {wa_meta['whatsapp_mode']}"))

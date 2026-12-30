"""
Comprehensive test suite for LohaGuru backend.
"""

from __future__ import annotations

import io

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from openpyxl import Workbook
from rest_framework import status
from rest_framework.test import APITestCase

from foundry.models import HeatBatch, SummaryAlertLog


class LohaGuruAPITests(APITestCase):
    def _auth_demo(self) -> dict:
        res = self.client.post("/api/auth/demo/", {}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("access", res.data)
        self.assertTrue(res.data["user"]["is_demo"])
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_health_and_grades_public(self):
        health = self.client.get("/api/health/")
        self.assertEqual(health.status_code, status.HTTP_200_OK)
        self.assertEqual(health.data["status"], "ok")

        grades = self.client.get("/api/grades/")
        self.assertEqual(grades.status_code, status.HTTP_200_OK)
        self.assertIn("SG Iron 400/15", grades.data["grades"])

    def test_demo_auth_auto_seeds_and_protects_seeded_heats(self):
        self._auth_demo()

        stats = self.client.get("/api/dashboard/stats/")
        self.assertEqual(stats.status_code, status.HTTP_200_OK)
        self.assertEqual(stats.data["total_heats"], 12)
        self.assertGreaterEqual(stats.data["active_heats_today"], 2)

        # Seeded demo heat cannot be deleted by demo user (403)
        seeded_heat = HeatBatch.objects.get(heat_id="HT-112")
        del_res = self.client.delete(f"/api/heats/{seeded_heat.id}/")
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_factory_data_isolation(self):
        self._auth_demo()
        demo_heats = self.client.get("/api/heats/")
        self.assertEqual(len(demo_heats.data), 12)
        ht112_id = HeatBatch.objects.get(heat_id="HT-112").id

        # Register a second factory
        reg = self.client.post(
            "/api/auth/register/",
            {
                "email": "plant2@lohaguru.in",
                "password": "StrongPassword123!",
                "factory_name": "Kalyani Castings",
                "name": "Vikram",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg.data['access']}")

        # Second factory sees 0 heats and cannot read Demo Steel Foundry's heat
        list_res = self.client.get("/api/heats/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 0)

        detail_res = self.client.get(f"/api/heats/{ht112_id}/")
        self.assertEqual(detail_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_excel_and_csv_upload_with_duplicate_skip(self):
        self._auth_demo()

        # Sample Excel download
        sample_res = self.client.get("/api/heats/sample-excel/")
        self.assertEqual(sample_res.status_code, status.HTTP_200_OK)
        self.assertGreater(len(sample_res.content), 500)

        # Upload CSV (one new, one duplicate HT-112)
        csv_content = (
            "heat_id,furnace_name,target_grade,carbon_pct,silicon_pct,manganese_pct,sulphur_pct,phosphorus_pct,energy_kwh,tonnage\n"
            "HT-301,Induction Furnace 1,SG Iron 400/15,3.62,2.45,0.22,0.012,0.030,1950,3.2\n"
            "HT-112,Induction Furnace 2,SG Iron 400/15,3.24,2.42,0.25,0.014,0.032,2140,3.4\n"
        ).encode("utf-8")
        csv_file = SimpleUploadedFile("batch.csv", csv_content, content_type="text/csv")
        csv_res = self.client.post("/api/heats/upload-excel/", {"file": csv_file}, format="multipart")
        self.assertEqual(csv_res.status_code, status.HTTP_200_OK)
        self.assertEqual(csv_res.data["created"], 1)
        self.assertEqual(csv_res.data["skipped"], 1)
        self.assertEqual(csv_res.data["errors"], [])

        # Upload XLSX (one new, one duplicate HT-301)
        wb = Workbook()
        ws = wb.active
        ws.append([
            "heat_id", "furnace_name", "target_grade",
            "carbon_pct", "silicon_pct", "manganese_pct", "sulphur_pct", "phosphorus_pct",
            "energy_kwh", "tonnage",
        ])
        ws.append(["HT-302", "Induction Furnace 2", "SG Iron 500/7", 3.55, 2.50, 0.45, 0.014, 0.031, 2100, 3.5])
        ws.append(["HT-301", "Induction Furnace 1", "SG Iron 400/15", 3.62, 2.45, 0.22, 0.012, 0.030, 1950, 3.2])
        buf = io.BytesIO()
        wb.save(buf)
        xlsx_file = SimpleUploadedFile(
            "batch.xlsx",
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        xlsx_res = self.client.post("/api/heats/upload-excel/", {"file": xlsx_file}, format="multipart")
        self.assertEqual(xlsx_res.status_code, status.HTTP_200_OK)
        self.assertEqual(xlsx_res.data["created"], 1)
        self.assertEqual(xlsx_res.data["skipped"], 1)

    @override_settings(GEMINI_API_KEY="")
    def test_ai_optimize_fallback_shape(self):
        self._auth_demo()
        ht112 = HeatBatch.objects.get(heat_id="HT-112")
        res = self.client.post(f"/api/heats/{ht112.id}/ai-optimize/", {}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["source"], "fallback")
        self.assertIn("summary", res.data)
        self.assertIsInstance(res.data["additions"], list)
        self.assertGreater(len(res.data["additions"]), 0)
        self.assertIn("total_estimated_cost_inr", res.data)
        self.assertIn("expected_result", res.data)

    def test_summary_pdf_bytes(self):
        self._auth_demo()
        res = self.client.get("/api/summary/pdf/?scope=today")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res["Content-Type"], "application/pdf")
        self.assertTrue(res.content.startswith(b"%PDF"))

    @override_settings(TWILIO_ACCOUNT_SID="", TWILIO_AUTH_TOKEN="", TWILIO_WHATSAPP_FROM="")
    def test_whatsapp_mocked_mode_and_wa_me_link(self):
        self._auth_demo()
        preview = self.client.get("/api/summary/preview/?scope=today")
        self.assertEqual(preview.status_code, status.HTTP_200_OK)
        self.assertTrue(preview.data["whatsapp_share_url"].startswith("https://wa.me/?text="))
        self.assertEqual(preview.data["whatsapp_mode"], "wa_me_dry_run")

        res = self.client.post("/api/whatsapp/send-summary/", {"scope": "today"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], SummaryAlertLog.STATUS_MOCKED)
        self.assertEqual(res.data["status_label"], "Mocked (Dry-run)")
        self.assertEqual(res.data["log"]["status_label"], "Mocked (Dry-run)")

    @override_settings(GEMINI_API_KEY="")
    def test_copilot_fallback_lookup_and_greeting(self):
        self._auth_demo()
        greet = self.client.post(
            "/api/copilot/chat/",
            {"message": "hi", "history": []},
            format="json",
        )
        self.assertEqual(greet.status_code, status.HTTP_200_OK)
        self.assertEqual(greet.data["source"], "fallback")
        self.assertIn("Namaste", greet.data["reply"])
        self.assertNotIn("Last 7 Days", greet.data["reply"])

        res = self.client.post(
            "/api/copilot/chat/",
            {"message": "What is the status of HT-112?", "history": []},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["source"], "fallback")
        self.assertIn("HT-112", res.data["reply"])
        self.assertIsInstance(res.data["quick_actions"], list)

    @override_settings(GEMINI_API_KEY="")
    def test_metallurgy_math_margin_and_needs_correction_label(self):
        self._auth_demo()
        ht112 = HeatBatch.objects.get(heat_id="HT-112")
        res = self.client.post(f"/api/heats/{ht112.id}/ai-optimize/", {}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        add = res.data["additions"][0]
        bd = add["calculation_breakdown"]
        self.assertAlmostEqual(bd["dosage_at_min_kg"], 10.02, places=2)
        self.assertAlmostEqual(bd["final_kg"], 11.95, places=2)
        self.assertEqual(bd["reagent_purity"], 0.98)
        self.assertEqual(bd["assumed_recovery"], 0.90)

        # HT-107 has high sulphur (0.029% > 0.02%) -> Needs correction + CaC2 utilization 0.35
        ht107 = HeatBatch.objects.get(heat_id="HT-107")
        detail = self.client.get(f"/api/heats/{ht107.id}/")
        self.assertEqual(detail.data["status_label"], "Needs correction")
        opt107 = self.client.post(f"/api/heats/{ht107.id}/ai-optimize/", {}, format="json")
        cac2_bd = opt107.data["additions"][0]["calculation_breakdown"]
        self.assertEqual(cac2_bd["assumed_recovery"], 0.35)

"""
Excel (.xlsx via openpyxl) and CSV (via built-in csv) import/export utilities.
No pandas is used anywhere in this module.
"""

from __future__ import annotations

import csv
import io
from typing import Iterable

from django.db import transaction
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill

from .constants import VALID_GRADES
from .models import HeatBatch, SpectrometerReading
from .services import evaluate_heat

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

REQUIRED_COLUMNS = [
    "heat_id",
    "furnace_name",
    "target_grade",
    "carbon_pct",
    "silicon_pct",
    "manganese_pct",
    "sulphur_pct",
    "phosphorus_pct",
    "energy_kwh",
    "tonnage",
]

NUMERIC_COLUMNS = [
    "carbon_pct",
    "silicon_pct",
    "manganese_pct",
    "sulphur_pct",
    "phosphorus_pct",
    "energy_kwh",
    "tonnage",
]


def _is_blank_row(values: Iterable) -> bool:
    return all(v is None or str(v).strip() == "" for v in values)


def _iter_xlsx_rows(file_bytes: bytes) -> tuple[list[str], list[tuple[int, list]]]:
    wb = load_workbook(filename=io.BytesIO(file_bytes), read_only=True, data_only=True)
    try:
        ws = wb.active
        rows_iter = ws.iter_rows(values_only=True)
        try:
            raw_headers = next(rows_iter)
        except StopIteration:
            return [], []

        headers = [str(h).strip() if h is not None else "" for h in raw_headers]
        data_rows = []
        for idx, row in enumerate(rows_iter, start=2):
            if _is_blank_row(row):
                continue
            data_rows.append((idx, list(row)))
        return headers, data_rows
    finally:
        wb.close()


def _iter_csv_rows(file_bytes: bytes) -> tuple[list[str], list[tuple[int, list]]]:
    try:
        text = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = file_bytes.decode("latin-1")

    reader = csv.reader(io.StringIO(text))
    try:
        raw_headers = next(reader)
    except StopIteration:
        return [], []

    headers = [str(h).strip() for h in raw_headers]
    data_rows = []
    for idx, row in enumerate(reader, start=2):
        if _is_blank_row(row):
            continue
        data_rows.append((idx, row))
    return headers, data_rows


def process_heat_upload(factory, uploaded_file) -> dict:
    """
    Validate and import .xlsx or .csv heat rows for a single factory.
    Returns {created, skipped, errors: [{row, reason}]}.
    """
    if uploaded_file.size > MAX_UPLOAD_BYTES:
        raise ValueError("File exceeds maximum allowed size of 5 MB.")

    filename = (uploaded_file.name or "").lower()
    file_bytes = uploaded_file.read()

    if filename.endswith(".xlsx"):
        headers, data_rows = _iter_xlsx_rows(file_bytes)
    elif filename.endswith(".csv"):
        headers, data_rows = _iter_csv_rows(file_bytes)
    else:
        raise ValueError("Unsupported file format. Please upload a .xlsx or .csv file.")

    if not headers:
        raise ValueError("The uploaded file is empty or missing a header row.")

    header_index = {h: i for i, h in enumerate(headers) if h}
    missing_cols = [col for col in REQUIRED_COLUMNS if col not in header_index]
    if missing_cols:
        raise ValueError(f"Missing required column(s): {', '.join(missing_cols)}")

    existing_ids = set(
        HeatBatch.objects.filter(factory=factory).values_list("heat_id", flat=True)
    )
    seen_in_file: set[str] = set()

    created = 0
    skipped = 0
    errors: list[dict] = []
    valid_records: list[dict] = []

    for row_num, row_vals in data_rows:
        def _cell(col_name: str):
            idx = header_index[col_name]
            return row_vals[idx] if idx < len(row_vals) else None

        heat_id = str(_cell("heat_id") or "").strip()
        furnace_name = str(_cell("furnace_name") or "").strip()
        target_grade = str(_cell("target_grade") or "").strip()

        if not heat_id:
            errors.append({"row": row_num, "reason": "Missing heat_id."})
            continue
        if not furnace_name:
            errors.append({"row": row_num, "reason": f"Row {heat_id}: missing furnace_name."})
            continue
        if target_grade not in VALID_GRADES:
            errors.append(
                {
                    "row": row_num,
                    "reason": f"Invalid target_grade '{target_grade}'. Allowed: {', '.join(VALID_GRADES)}.",
                }
            )
            continue

        if heat_id in existing_ids or heat_id in seen_in_file:
            skipped += 1
            continue

        parsed_nums: dict[str, float] = {}
        num_error = None
        for col in NUMERIC_COLUMNS:
            raw_val = _cell(col)
            try:
                val = float(str(raw_val).strip())
            except (TypeError, ValueError):
                num_error = f"Invalid numeric value for '{col}': {raw_val!r}"
                break
            if col in {"energy_kwh", "tonnage"} and val <= 0:
                num_error = f"'{col}' must be greater than 0."
                break
            if col not in {"energy_kwh", "tonnage"} and (val < 0 or val > 100):
                num_error = f"'{col}' must be between 0 and 100."
                break
            parsed_nums[col] = round(val, 4)

        if num_error:
            errors.append({"row": row_num, "reason": num_error})
            continue

        seen_in_file.add(heat_id)
        valid_records.append(
            {
                "heat_id": heat_id,
                "furnace_name": furnace_name,
                "target_grade": target_grade,
                **parsed_nums,
            }
        )

    with transaction.atomic():
        for rec in valid_records:
            heat = HeatBatch.objects.create(
                factory=factory,
                heat_id=rec["heat_id"],
                furnace_name=rec["furnace_name"],
                target_grade=rec["target_grade"],
                energy_kwh=round(rec["energy_kwh"], 2),
                tonnage=round(rec["tonnage"], 3),
            )
            SpectrometerReading.objects.create(
                heat_batch=heat,
                carbon_pct=rec["carbon_pct"],
                silicon_pct=rec["silicon_pct"],
                manganese_pct=rec["manganese_pct"],
                sulphur_pct=rec["sulphur_pct"],
                phosphorus_pct=rec["phosphorus_pct"],
            )
            status_val, _ = evaluate_heat(heat)
            heat.status = status_val
            heat.save(update_fields=["status"])
            created += 1

    return {
        "created": created,
        "skipped": skipped,
        "errors": errors,
    }


def generate_sample_excel_bytes() -> bytes:
    """Generate a ready-to-upload .xlsx template with 5 realistic sample rows."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Heats_Template"

    ws.append(REQUIRED_COLUMNS)
    header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    sample_rows = [
        ["HT-201", "Induction Furnace 1", "SG Iron 400/15", 3.65, 2.48, 0.25, 0.012, 0.030, 1980, 3.2],
        ["HT-202", "Induction Furnace 2", "SG Iron 500/7", 3.55, 2.52, 0.45, 0.014, 0.031, 2140, 3.5],
        ["HT-203", "Induction Furnace 1", "Mild Steel Grade A", 0.20, 0.24, 0.72, 0.022, 0.024, 2450, 3.8],
        ["HT-204", "Induction Furnace 3", "SG Iron 400/15", 3.22, 2.38, 0.26, 0.013, 0.032, 2060, 3.3],
        ["HT-205", "Induction Furnace 2", "SG Iron 500/7", 3.60, 2.10, 0.44, 0.015, 0.033, 2210, 3.4],
    ]
    for row in sample_rows:
        ws.append(row)

    for col in ws.columns:
        max_len = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[col[0].column_letter].width = max(max_len + 4, 14)

    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()

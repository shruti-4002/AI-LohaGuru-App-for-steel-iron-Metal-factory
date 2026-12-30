"""
Centralized metallurgy grade specifications, target aim margins, and
transparent reagent purity / furnace recovery / reference INR/kg constants.
"""

ELEMENT_META = [
    {"key": "carbon_pct", "label": "Carbon (C)", "short": "C", "unit": "%"},
    {"key": "silicon_pct", "label": "Silicon (Si)", "short": "Si", "unit": "%"},
    {"key": "manganese_pct", "label": "Manganese (Mn)", "short": "Mn", "unit": "%"},
    {"key": "sulphur_pct", "label": "Sulphur (S)", "short": "S", "unit": "%"},
    {"key": "phosphorus_pct", "label": "Phosphorus (P)", "short": "P", "unit": "%"},
]

GRADE_SPECS = {
    "SG Iron 400/15": {
        "carbon_pct": {"min": 3.50, "max": 3.85},
        "silicon_pct": {"min": 2.20, "max": 2.75},
        "manganese_pct": {"min": 0.10, "max": 0.40},
        "sulphur_pct": {"min": 0.00, "max": 0.02},
        "phosphorus_pct": {"min": 0.00, "max": 0.05},
    },
    "SG Iron 500/7": {
        "carbon_pct": {"min": 3.40, "max": 3.75},
        "silicon_pct": {"min": 2.30, "max": 2.80},
        "manganese_pct": {"min": 0.30, "max": 0.60},
        "sulphur_pct": {"min": 0.00, "max": 0.02},
        "phosphorus_pct": {"min": 0.00, "max": 0.05},
    },
    "Mild Steel Grade A": {
        "carbon_pct": {"min": 0.15, "max": 0.25},
        "silicon_pct": {"min": 0.15, "max": 0.35},
        "manganese_pct": {"min": 0.50, "max": 0.90},
        "sulphur_pct": {"min": 0.00, "max": 0.04},
        "phosphorus_pct": {"min": 0.00, "max": 0.04},
    },
}

VALID_GRADES = tuple(GRADE_SPECS.keys())

# Configurable target aim margin above minimum spec so melt stays safely inside
# specification after sampling/furnace variance (clamped <= max - 0.02).
TARGET_MARGIN_PCT = {
    "carbon_pct": 0.05,
    "silicon_pct": 0.05,
    "manganese_pct": 0.03,
}

# Transparent Indian foundry additive constants:
# dosage_kg = deficit_kg / (purity * recovery)
ADDITIVE_CONFIG = {
    "carbon_pct": {
        "material": "Calcined Petroleum Coke (CPC 98% C)",
        "rate_inr_per_kg": 92.0,
        "rate_note": "Estimated reference rate",
        "purity": 0.98,
        "recovery": 0.90,
        "assumption_note": "CPC 98% purity with 90% typical induction-furnace carbon recovery.",
    },
    "silicon_pct": {
        "material": "Ferro Silicon (FeSi 72%)",
        "rate_inr_per_kg": 135.0,
        "rate_note": "Estimated reference rate",
        "purity": 0.72,
        "recovery": 0.88,
        "assumption_note": "FeSi 72% purity with 88% industry rule-of-thumb silicon recovery.",
    },
    "manganese_pct": {
        "material": "High-Carbon Ferro Manganese (FeMn 75%)",
        "rate_inr_per_kg": 115.0,
        "rate_note": "Estimated reference rate",
        "purity": 0.75,
        "recovery": 0.85,
        "assumption_note": "FeMn 75% purity with 85% induction-furnace manganese recovery.",
    },
    "sulphur_pct": {
        "material": "Calcium Carbide Desulphurizer (CaC2)",
        "rate_inr_per_kg": 85.0,
        "rate_note": "Estimated reference rate",
        "purity": 0.80,
        "recovery": 0.35,
        "assumption_note": (
            "Engineering estimate: CaC2 desulphurization is kinetically limited "
            "(CaS/graphite shell slows reaction in real melts), so a 35% utilization "
            "factor is applied. Requires desulphurization & slag removal."
        ),
    },
    "phosphorus_pct": {
        "material": "Low-P Steel Scrap Dilution Charge",
        "rate_inr_per_kg": 42.0,
        "rate_note": "Estimated reference rate",
        "purity": 1.00,
        "recovery": 0.50,
        "assumption_note": (
            "Engineering estimate: phosphorus requires oxidizing slag practice or "
            "low-P scrap dilution rather than simple alloy addition."
        ),
    },
}

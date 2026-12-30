# LohaGuru — Factory Supervisor User Guide

Welcome to **LohaGuru**, your shift assistant for induction-furnace melt quality, ChargeMix corrections, and daily WhatsApp/PDF reporting.

## 1. Logging In or Trying the Demo
- **Explore Demo**: Click **Try Demo** on the login screen to open **Demo Steel Foundry** with 12 sample heats across the last 7 days. *(Note: Sample demo heats cannot be deleted, so the demo stays clean for everyone.)*
- **Your Own Factory**: Sign up with your email, password, and factory name. All your heats, PDFs, and WhatsApp logs are completely private to your factory.

## 2. Logging Spectrometer Readings
1. Enter **Heat ID** (e.g., `HT-201`), **Furnace Name**, **Target Grade** (`SG Iron 400/15`, `SG Iron 500/7`, or `Mild Steel Grade A`), **Energy (kWh)**, and **Tonnage**.
2. Enter the 5 spectrometer percentages: **Carbon (C)**, **Silicon (Si)**, **Manganese (Mn)**, **Sulphur (S)**, and **Phosphorus (P)**.
3. LohaGuru automatically marks the heat:
   - **PASS**: All 5 elements are inside target grade limits. Ready to tap!
   - **NEEDS ADDITION**: One or more elements are low or high.

## 3. Bulk Uploading from Excel or CSV
- Download the **Sample Excel Template** to see the exact column format.
- Upload your `.xlsx` or `.csv` file (up to 5 MB). Duplicate Heat IDs already in your factory are automatically skipped so nothing is overwritten by mistake.

## 4. Getting ChargeMix Trim Suggestions
- Open any **NEEDS ADDITION** heat and click **AI ChargeMix Optimize**.
- LohaGuru calculates exact kg additions (e.g., *Calcined Petroleum Coke*, *Ferro Silicon 72%*, *Ferro Manganese*) and estimated INR cost based on your melt tonnage.

## 5. Downloading Summary PDF & Sending WhatsApp Reports
- Choose a time range: **Today**, **Last 7 Days**, or **All Heats**.
- **Summary PDF**: View or download a clean executive report with KPIs, flagged heats, and the full heat log.
- **WhatsApp Summary**:
  1. **Step 1 (First time / every 3 days)**: Click the Twilio Sandbox join link and send the join message on WhatsApp.
  2. **Step 2**: Save your plant head's WhatsApp number in `E.164` format (e.g., `+919876543210`) and click **Send Summary**.

## 6. Asking LohaGuru Copilot
Use the chat assistant to ask plain-English questions like:
- *"Give me today's shift summary"*
- *"Which heats need additions right now?"*
- *"What is the status of HT-112?"*
- *"How is our kWh/ton energy trend?"*

# 🛡️ DocuShield AI — Air-Gapped PII Redactor & Client NDA Auditor

> **Hacktoberfest 2026 DEV Challenge Submission — Week 2: "Side Hustle"**
> *Built with Open-Weight Models & Local AI at its Core*

[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-emerald)](https://github.com/)
[![Local AI](https://img.shields.io/badge/Model-Gemma%203%204B-cyan)](https://ollama.com/library/gemma3)
[![Runtime](https://img.shields.io/badge/Runtime-Ollama%20Air--Gapped-green)](https://ollama.ai)
[![Privacy](https://img.shields.io/badge/Cloud%20Data%20Leak-0.00%25-brightgreen)](file:///README.md)
[![Apache License 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

---

## 💡 The Commercial Problem & Side Hustle Thesis

Every day, millions of **freelance developers, fractional executives, paralegals, virtual assistants, accountants, and solo agency founders** handle confidential client contracts, invoices, and sensitive documents.

When they want to sanitize a document, redact PII (personally identifiable information), or audit a 20-page Master Services Agreement (MSA) for predatory legal traps, **they face a fatal dilemma**:

1. **The Cloud Leak Trap**: Pasting client contracts into ChatGPT, Claude, or proprietary cloud APIs directly violates **Client NDAs, GDPR, HIPAA, and CCPA**. Unreleased patents, client rates, employee compensation, and bank routing numbers are transmitted across public internet wires to third-party data centers.
2. **The Cloud Cost Trap**: Cloud document redaction APIs charge **$0.04 to $0.20 per page**. For a solo consultant or paralegal scrubbing hundreds of pages a month, cloud bills destroy their profit margins.
3. **The Offline Dilemma**: Consultants often work in transit (airplanes, client offices, remote sites) without high-speed Wi-Fi or behind strict corporate firewalls.

**DocuShield AI solves this entirely.**
It is an air-gapped, 100% on-device PII scrubber and contract risk auditor running locally on your laptop powered by Google's open-weight **Gemma 3 4B** through **Ollama**.

---

## 🚀 Key Features

* **🔒 100% Air-Gapped Local Inference**: 0.00 KB leaves your machine. Documents are processed in RAM and never stored in remote databases.
* **⚡ Hybrid Dual-Engine Redaction**:
  * *Layer 1 (Sub-millisecond Regex Engine)*: Instantly catches SSNs, credit cards, bank routing/IBAN, phone numbers, emails, addresses, and monetary rates without hallucination.
  * *Layer 2 (Local Open-Weight Gemma 3 4B)*: Comprehends semantic entities (executive counterparties, secret project codenames, compensation structures) and evaluates contract clauses.
* **🎭 3 Flexible Masking Modes**:
  * `██ Blackout`: Visual black box classified document masking.
  * `[TOKENS]`: Reversible structured tokens (e.g., `[REDACTED_CLIENT_#1]`, `[REDACTED_SSN_#1]`).
  * `Pseudonyms`: Synthetic, realistic replacement names and companies for client-facing software testing.
* **⚖️ Freelancer Contract & NDA Risk Auditor**:
  * Detects uncapped liabilities and unilateral indemnification traps.
  * Flags broad IP assignments that try to steal your pre-existing code and developer tools.
  * Warns about Net-90 delayed payment terms and missing kill fees.
  * Provides **one-click copyable counter-proposals** to email back to clients.
* **💰 Side Hustle Monetization Model & Interactive ROI Calculator**:
  * Demonstrates real willingness to pay ($39 lifetime license vs $19/seat agency pack).
  * Built-in ROI calculator showing $1,800+/mo in billable time saved and $0 cloud API overhead.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client [User Laptop - 100% Offline / Localhost]
        UI[Modern Glassmorphism UI\nPlus Jakarta Sans & JetBrains Mono]
        PDF[PDF / TXT / DOCX Parser\nLocal Memory Only]
        
        subgraph Hybrid_Pipeline [DocuShield Dual-Engine Core]
            L1[Layer 1: Deterministic Regex Engine\nSSN, Cards, Phones, Emails, Rates]
            L2[Layer 2: Local Gemma 3 4B\nOllama Air-Gapped API :11434]
            L3[Layer 3: Masking & Token Replacement\nBlackout / Smart Tokens / Pseudonyms]
        end
        
        UI -->|Upload Document| PDF
        PDF --> L1
        L1 --> L2
        L2 --> L3
        L3 -->|Scrubbed Text & Audit Log| UI
        L2 -->|Contract Risk & Counter-Proposals| UI
    end
    
    Cloud[External Cloud / Internet]
    Hybrid_Pipeline -.->|🚫 ZERO BYTES SENT| Cloud
```

---

## 💻 Tech Stack

* **Core Runtime**: Node.js v24 (Express, Multer, `pdf-parse`)
* **Open-Source AI Model**: **Gemma 3 4B** (4.3B parameter multimodal/text open-weight model with 131k context length)
* **Local Inference Harness**: **Ollama** (v0.35+)
* **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Dark Glassmorphism Design System, responsive grid, zero external framework overhead)
* **Hardware Accelerated**: NVIDIA GeForce RTX 4050 / Apple Silicon / CPU Fallback

---

## 🛠️ Quickstart (Running Locally)

### 1. Prerequisites
* Install [Ollama](https://ollama.com)
* Pull the open-weight model:
  ```bash
  ollama pull gemma3:4b
  ollama serve
  ```

### 2. Clone & Install
```bash
git clone https://github.com/grkadam7/docushield-ai.git
cd docushield-ai
npm install
```

### 3. Launch
```bash
npm start
```
Open **`http://localhost:3000`** in your browser.

---

## 📊 Why Open Innovation Matters for this Build

| Attribute | Proprietary Cloud APIs (OpenAI / Claude) | DocuShield AI (Open-Weight Gemma 3 + Ollama) |
| :--- | :--- | :--- |
| **Confidential Data Egress** | Transmitted over public web to corporate servers | **100% Air-Gapped on localhost (0 bytes leave RAM)** |
| **Per-Document Cost** | $0.04 to $0.25 per page in API token fees | **$0.00 forever (Infinite free inference)** |
| **Offline Execution** | Requires persistent broadband internet | **Runs seamlessly on laptops with zero Wi-Fi** |
| **Compliance Safety** | High risk of NDA, GDPR, and HIPAA violations | **100% compliant with strict non-disclosure terms** |
| **Model Freedom** | Vendor lock-in, price hikes, sudden deprecations | **Swap models freely (Gemma 3, Llama 3, Mistral)** |

---

## 📄 License

DocuShield AI's original source code is available under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for copyright information. Third-party packages and separately installed models retain their own terms.

Built with pride for the **Hacktoberfest 2026 DEV Challenge**.

# 🎨 NPC Forge — 1-Page Hackathon Poster Design & Content
**Track 2: Development & Local Deployment of Private AI Agents**  
*Author: Md Faizan | GitHub: faizangit123/npc-forge*

---

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                         ⚒️ NPC FORGE                                             │
│                 100% Offline, Local-First AI Co-Developer for Game Creators                      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📌 1. ONE-LINE TAGLINE
> *"Empowering indie game studios with a private, local-first AI co-developer that audits lore consistency, analyzes crash logs, and flags balance outliers — with 0 cloud dependencies."*

---

## 🚨 2. THE PROBLEM vs. 💡 THE SOLUTION

| 🚨 Problem | 💡 Solution (NPC Forge) |
|---|---|
| **IP Leakage Risks:** Cloud LLMs expose unreleased lore, story twists & IP. | **100% Offline Local AI:** Powered by local Ollama & AMD Radeon™ GPUs via ROCm. |
| **API Costs & Limits:** High subscription fees for large context windows. | **Zero API Fees:** 0 cloud tokens used, 0 monthly costs. |
| **No Offline Support:** Studio workflows break when offline. | **Workstation Residency:** Runs locally on laptop/desktop hardware. |

---

## ⚡ 3. KEY FEATURES (4 SPECIALIZED AGENT TOOLS)

1. 🛡️ **Canon Consistency Checker (Hero Feature):**  
   Compares dialogue drafts against canonical lore bibles and flags exact contradictions with line-by-line quotes and source citations.
2. 📖 **Grounded NPC Dialogue Generator:**  
   Generates authentic, in-character dialogue grounded directly in retrieved game lore passages via cosine RAG.
3. 🐛 **Crash Log Analyzer:**  
   Parses Unity (`NullReferenceException`) and Godot stack traces to pinpoint root-cause null asset references.
4. ⚖️ **Game Balance Outlier Flagger:**  
   Executes statistical z-score auditing on item/weapon stats (`|z| > 2.0`) to highlight numeric anomalies.
5. 📊 **Retrieval Confidence HUD:**  
   Provides instant visual feedback on RAG context quality (High 🟢 / Medium 🟡 / Low 🔴 / None ⚪).

---

## 🏗️ 4. SIMPLE AGENT ARCHITECTURE

```
┌──────────────┐     HTTP / SSE     ┌────────────────────────┐    Local API    ┌──────────────────────┐
│  USER / UI   │ ───────────────► │   4-Stage Agent Router │ ────────────► │ Local Ollama (ROCm)  │
│  (React 18)  │ ◄─────────────── │  (Deterministic Rules) │ ◄──────────── │ (llama3.1 / nomic)   │
└──────────────┘                    └───────────┬────────────┘                └──────────────────────┘
                                                │
                                    ┌───────────▼────────────┐
                                    │ RAG VectorStore & Docs │
                                    │ (Cosine + TF-IDF)      │
                                    └────────────────────────┘
```

---

## 🛠️ 5. TECH STACK

- **Frontend:** React 18, Vite, Custom Dark Glassmorphism CSS, SSE Real-Time Streaming
- **Backend:** Node.js, Express, Mongoose
- **Local AI Acceleration:** Ollama (`llama3.1:8b` + `nomic-embed-text`) + AMD ROCm™ (`HSA_OVERRIDE_GFX_VERSION=11.0.0`)
- **Storage:** MongoDB Local Instance (`mongodb://localhost:27017`)

---

## 📸 6. VISUAL SCREENSHOT CALLOUTS

- 📷 **Screenshot 1 (Main Dashboard):** Cinematic dark UI with Arcane Core hero banner & 4 specialized feature cards.
- 📷 **Screenshot 2 (Lore Consistency Check):** Contradiction Card showing Claim vs. Actual Lore quote with 🟢 High Confidence Telemetry HUD.
- 📷 **Screenshot 3 (Crash & Balance Audits):** Detected crash stack trace analysis and statistical z-score balance outlier table.

---

## 🔗 7. SUBMISSION METADATA & QR CODE LINK

- **Repository:** `https://github.com/faizangit123/npc-forge`
- **Track:** Track 2: Development & Local Deployment of Private AI Agents
- **Author:** Md Faizan

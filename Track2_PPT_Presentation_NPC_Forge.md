# 📊 NPC Forge — AMD AI Hackathon PPT Slide Deck
**Track 2: Development & Local Deployment of Private AI Agents**
*Author: Md Faizan | Project: NPC Forge*

---

## Slide 1: Title & Product Overview
**Title:** ⚒️ NPC Forge — 100% Offline AI Co-Developer for Game Creators  
**Subtitle:** Private, High-Performance Local AI Agent Engine Accelerated by AMD Radeon™ GPUs  

### Key Highlights:
- **Target Audience:** Indie game studios, narrative designers, technical directors.
- **Core Value:** Zero cloud API dependencies, 100% local IP privacy, zero subscription fees.
- **Stack:** React 18, Node.js, Mongoose, Local Ollama API, AMD ROCm™ GPU Acceleration.

---

## Slide 2: Problem & Application Scenario
**Headline:** Protecting Game Studio IP While Boosting Developer Productivity  

### The Pain Points:
1. **IP Leakage Risks:** Cloud LLM APIs expose unreleased lore bibles, plot twists, and source code to third-party servers.
2. **API Cost & Rate Limits:** Subscription fees scale aggressively with large lore context windows.
3. **Connectivity Dependency:** Game devs require robust tools that work seamlessly offline on local workstations.

### The Solution:
NPC Forge processes all lore, crash logs, and balancing data 100% locally on workstation hardware powered by AMD Radeon™ GPUs.

---

## Slide 3: Agent Architecture & Core Capabilities
**Headline:** Multi-Tool Agentic Reasoning Pipeline  

### 4 Specialized AI Tools:
1. 🛡️ **Canon Consistency Checker (Hero Feature):** Audits dialogue drafts against lore bibles; outputs line-by-line contradiction cards.
2. 📖 **Lore Dialogue Generator:** Generates in-character NPC dialogue grounded in retrieved RAG passages.
3. 🐛 **Crash Log Analyzer:** Parses Unity & Godot stack traces to pinpoint root-cause null reference exceptions.
4. ⚖️ **Game Balance Outlier Flagger:** Performs statistical z-score auditing on item stats to flag numeric anomalies (`|z| > 2.0`).

### Deterministic 4-Stage Agent Router:
- Operates in **<1ms** with **0 LLM token waste**.
- Evaluates file types, structural regex, and keyword intent scores.

---

## Slide 4: RAG Engine & 4-Tier Embedding Fallback
**Headline:** Guaranteed 100% Uptime & Transparent Context Telemetry  

### 4-Tier Fallback Ladder:
| Level | Engine | Target | Latency | Benefit |
|:---:|:---|:---:|:---:|:---|
| **0** | AMD ROCm GPU (`nomic-embed-text`) | Radeon VRAM | ~15ms | Maximum quality & speed |
| **1** | Multi-Thread CPU | CPU Cores | ~120ms | Fallback on VRAM pressure |
| **2** | Local JS ONNX Engine | In-Process | ~40ms | Fallback if service drops |
| **3** | Pure JS TF-IDF Matcher | In-Process | <1ms | Instant emergency search |

### Context Telemetry HUD:
Displays real-time **Similarity %**, **Chunks**, **Files**, and **Confidence Level (High 🟢 / Medium 🟡 / Low 🔴 / None ⚪)**.

---

## Slide 5: AMD Radeon™ GPU & ROCm Acceleration
**Headline:** High-Throughput Local Inference Optimization  

### Hardware & Driver Setup:
```bash
export HSA_OVERRIDE_GFX_VERSION=11.0.0
export OLLAMA_NUM_PARALLEL=4
export OLLAMA_MAX_LOADED_MODELS=2
```

### Key Performance Accomplishments:
- ⚡ **Time-To-First-Token (TTFT):** < 800ms initial response start.
- 🚀 **Generation Velocity:** ~45–60 tokens/sec on AMD Radeon™ RX 7900 Series.
- 📡 **Unbuffered SSE Streaming:** Socket `setNoDelay(true)` and `res.flush()` eliminate TCP buffering for fluid typing.
- ⏱️ **Model-Swapping Elimination:** 150ms embedding timeout race prevents GPU memory swapping stalls.

---

## Slide 6: Summary & Practical Impact
**Headline:** The Future of Private, Local AI Co-Development  

### Why NPC Forge Wins Track 2:
- ✅ **Functional Completeness (60 pts):** Full-featured local agent UI, multi-tool router, RAG memory, and telemetry.
- ✅ **AMD GPU Optimization (40 pts):** Native ROCm execution, low TTFT, streaming flush, and multi-thread acceleration.
- ✅ **Real-World Value:** Empowers indie studios to build richer game worlds securely.

**Repository:** `https://github.com/faizangit123/npc-forge`  
**License:** Open Source (MIT)

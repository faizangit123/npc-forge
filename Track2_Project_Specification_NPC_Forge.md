# ⚒️ NPC Forge — Technical Project Specification
**AMD Radeon AI Hackathon — Track 2: Development & Local Deployment of Private AI Agents**

---

## 1. Executive Summary & Application Scenario

### 1.1 Problem Statement
Indie game development studios and narrative designers manage sensitive intellectual property (IP), including unreleased plot scripts, secret lore bibles, proprietary source code, and internal balance configurations. Cloud-based LLM APIs expose game studios to severe IP leak risks, high API subscription costs, latency spikes, and strict offline development constraints.

### 1.2 Solution: NPC Forge
**NPC Forge** is an offline, local-first AI co-developer tailored specifically for game developers. It operates 100% locally on workstation hardware using **Ollama** accelerated by **AMD Radeon™ GPUs via ROCm**. 

NPC Forge acts as an intelligent multi-tool agent capable of:
- **Lore-Accurate Dialogue Generation**: Grounding NPC responses directly in game lore bibles using RAG.
- **Canon Consistency Checking**: Auditing draft dialogue against canonical lore to flag contradictions line-by-line.
- **Unity & Godot Crash Analysis**: Parsing raw stack traces to diagnose null references and missing asset references.
- **Game Balance Outlier Detection**: Statistical z-score auditing of weapon/item stats to highlight numeric anomalies.

---

## 2. Agent System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          React 18 + Vite Frontend                           │
│           (Dark Fantasy Theme, SSE Real-Time Streaming, Telemetry HUD)       │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTP POST / SSE Stream
┌──────────────────────────────────────▼──────────────────────────────────────┐
│                           Express / Node.js Backend                         │
│                                                                             │
│  ┌──────────────────────┐    ┌────────────────────┐    ┌─────────────────┐  │
│  │ 4-Stage Agent Router │    │ 4-Level Embedding  │    │ VectorStore     │  │
│  │ (Deterministic Rules)│    │ (Ollama/ROCm/TFIDF)│    │ (In-Memory RAG) │  │
│  └──────────┬───────────┘    └─────────┬──────────┘    └────────┬────────┘  │
└─────────────┼──────────────────────────┼────────────────────────┼───────────┘
              │                          │                        │
┌─────────────▼────────┐    ┌────────────▼─────────┐   ┌──────────▼───────────┐
│  Ollama REST API     │    │  Local MongoDB Store │   │  Demo Test Corpus    │
│  (llama3.1:8b /      │    │  (Lore, Chunks,      │   │  (Lore TXT, Unity    │
│   nomic-embed-text)  │    │   Conversations)     │   │   Log, Balance JSON) │
└──────────────────────┘    └──────────────────────┘   └──────────────────────┘
```

---

## 3. Core Agent Capabilities

### 3.1 4-Stage Deterministic Agent Router
Routing executes in under **1ms** with zero LLM token waste:
1. **Stage 1 — Attachment Inspection**: Directs `.json` / `.csv` to Balance Flagger, `.log` to Crash Analyzer.
2. **Stage 2 — Structural Regex**: Matches Unity/Godot stack traces and JSON arrays.
3. **Stage 3 — Intent Keyphrase Scoring**: Evaluates action verbs (`check`, `verify`, `dialogue`, `stats`).
4. **Stage 4 — Resolution & Fallback**: Executes highest-scoring tool above threshold (50) or defaults to general assistant.

### 3.2 4-Tier Embedding & RAG Fallback Engine
Guarantees 100% uptime even under VRAM or driver constraints:

| Level | Engine | Execution | Latency | Trigger Condition |
|:---:|:---|:---:|:---:|:---|
| **0** | AMD ROCm GPU (`nomic-embed-text`) | Radeon GPU | ~15ms | Primary happy path |
| **1** | CPU Parallel Inference | Multi-thread CPU | ~120ms | High VRAM utilization |
| **2** | Local JS ONNX Engine | In-Process JS | ~40ms | Model service offline |
| **3** | Pure JS TF-IDF Matcher | In-Process JS | <1ms | Instant emergency fallback |

---

## 4. AMD Radeon GPU & ROCm Acceleration Plan

### 4.1 ROCm Execution Setup
NPC Forge leverages the **AMD ROCm™ open software platform** for high-throughput local AI inference on AMD Radeon™ RX 7000 Series GPUs (e.g. RX 7900 XTX / RX 7900 GRE):

- **Environment Override**:
  ```bash
  export HSA_OVERRIDE_GFX_VERSION=11.0.0
  export OLLAMA_NUM_PARALLEL=4
  export OLLAMA_MAX_LOADED_MODELS=2
  ```
- **Execution Pipeline**:
  - `llama3.1:8b` (4-bit quant `Q4_K_M`) is pinned into Radeon VRAM for prompt evaluation and generation.
  - `nomic-embed-text` is loaded concurrently for fast embedding computation.

### 4.2 Inference Speed Optimizations
- **Stream Flush Architecture**: Socket `setNoDelay(true)` and `res.flush()` bypass TCP Nagle buffering for token-by-token streaming.
- **Parallel Core Multi-Threading**: Set `num_thread: 12` and `num_ctx: 2048` for low latency prompt attention passes.
- **Embedding Race Timeout**: 150ms race condition between ROCm embeddings and TF-IDF prevents model-swapping latency stalls.

---

## 5. Submission Checklist (Track 2)

- [x] **Project Source Code**: Available at `https://github.com/faizangit123/npc-forge`
- [x] **README Setup Guide**: Documented with ROCm and AMD Radeon environment setup.
- [x] **Specification Document**: This document (`Track2_Project_Specification_NPC_Forge.md`).
- [x] **Recording Storyboard**: 150-second visual presentation storyboard ready.
- [x] **PR Submission Format**: `Track 2, Md Faizan, NPC Forge`

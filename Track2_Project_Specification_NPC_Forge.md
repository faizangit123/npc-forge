# ⚒️ NPC Forge — Technical Project Specification
**AMD Radeon AI Hackathon — Track 2: Development & Local Deployment of Private AI Agents**

---

## 1. Executive Summary & Application Scenario

### 1.1 Problem Statement
Indie game development studios and narrative designers manage sensitive intellectual property (IP), including unreleased plot scripts, secret lore bibles, proprietary source code, and internal balance configurations. Cloud-based LLM APIs expose game studios to severe IP leak risks, high API subscription costs, latency spikes, and strict offline development constraints.

### 1.2 Solution: NPC Forge
**NPC Forge** is an offline, local-first AI co-developer tailored specifically for game developers. Use the local client with local Ollama and MongoDB for private work. Installation downloads dependencies and models. The hosted client forwards requests to a remote API. Keep confidential material out of the hosted demo.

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
│  │ 4-Stage Agent Router │    │ Embedding Search   │    │ VectorStore     │  │
│  │ (Deterministic Rules)│    │ (Ollama/keyword)  │    │ (In-Memory RAG) │  │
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
The router scores inputs without a model call.
1. **Stage 1 — Attachment Inspection**: Directs `.json` / `.csv` to Balance Flagger, `.log` to Crash Analyzer.
2. **Stage 2 — Structural Regex**: Matches Unity/Godot stack traces and JSON arrays.
3. **Stage 3 — Intent Keyphrase Scoring**: Evaluates action verbs (`check`, `verify`, `dialogue`, `stats`).
4. **Stage 4 — Resolution & Fallback**: Scores below 40 default to dialogue. Close scores use tool priority.

### 3.2 Retrieval and fallback

Ollama computes embeddings on available hardware. If an embedding fails or exceeds 90 seconds, search falls back to word frequencies. Searches also use words for passages with missing or incompatible vectors. The next request tries Ollama again. Generating an answer still requires the configured language model.

## 4. AMD Radeon GPU and ROCm acceleration

On supported systems Ollama can use Radeon hardware via ROCm. Use `ollama ps` during generation to inspect placement. The app requests ten minutes of residency for both models. Cold starts and swaps can still occur when memory is limited.

See the [setup guide](README.md) and [project specification](PROJECT_SPECIFICATION.md) for local deployment and testing.

## 5. Submission Checklist (Track 2)

- [x] **Project Source Code**: Available at `https://github.com/faizangit123/npc-forge`
- [x] **README Setup Guide**: Documented with ROCm and AMD Radeon environment setup.
- [x] **Specification Document**: This document (`Track2_Project_Specification_NPC_Forge.md`).
- [x] **Recording Storyboard**: 150-second visual presentation storyboard ready.
- [x] **PR Submission Format**: `Track 2, Md Faizan, NPC Forge`

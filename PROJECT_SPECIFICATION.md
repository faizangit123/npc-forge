# NPC Forge — Project Specification Document

> **AMD AI DevMaster Hackathon 2026 — Track 2: Development & Local Deployment of Private AI Agents**  
> **Author:** MD FAIZAN  
> **Demo Video:** [https://youtu.be/6mcwPZwesng](https://youtu.be/6mcwPZwesng)  
> **Repository:** [https://github.com/faizangit123/npc-forge](https://github.com/faizangit123/npc-forge)

---

## 1. Application Scenarios

**NPC Forge** is a 100% offline, local-first AI co-developer designed for indie game developers who need to:

- **Write lore-accurate NPC dialogue** grounded in their game's canonical world-building documents.
- **Audit dialogue drafts for lore contradictions** before shipping to production.
- **Debug Unity/Godot crash logs** with automated root-cause analysis.
- **Balance game item/weapon stats** using statistical outlier detection (z-score analysis).

### Target Users
- Solo indie game developers and small studios (1–10 person teams).
- Game narrative designers managing large lore bibles (50+ pages of world history, faction dossiers, NPC profiles).
- QA engineers processing crash logs and balance spreadsheets.

### Why Offline Matters
Game studios hold their most valuable IP in unreleased lore, plot twists, and proprietary mechanics. Sending this data to cloud LLM APIs (OpenAI, Anthropic, etc.) poses severe IP leakage risks. NPC Forge ensures **zero data leaves the developer's workstation**.

---

## 2. Agent Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│                     React 18 + Vite Frontend                          │
│            (Glass-morphism Dark UI, SSE Streaming)                    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / SSE (/api)
┌───────────────────────────────────▼────────────────────────────────────┐
│                     Express / Node.js Backend                          │
│                                                                        │
│  ┌──────────────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │ 4-Stage Agent Router │   │ 4-Level Embedder │   │ VectorStore    │  │
│  │ (Deterministic Rules)│   │ (GPU/CPU/JS/TF-IDF)│   │ (In-Memory RAG)│  │
│  └──────────────────────┘   └──────────────────┘   └────────────────┘  │
│                                                                        │
│  ┌─────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │Lore Dialogue│ │ Lore Checker │ │Crash Analyzer│ │Balance Flagger │  │
│  │  Generator  │ │(Contradiction│ │(Unity/Godot) │ │ (Z-Score Stats)│  │
│  │    (RAG)    │ │   Auditor)   │ │              │ │                │  │
│  └─────────────┘ └──────────────┘ └──────────────┘ └────────────────┘  │
└──────────────┬────────────────────────┬─────────────────────┬──────────┘
               │                        │                     │
┌──────────────▼──────┐   ┌─────────────▼──────┐   ┌──────────▼──────────┐
│   Local Ollama API  │   │  Local MongoDB DB  │   │ Local Sample Corpus │
│ (llama3.1:8b /      │   │ (LoreDoc, Chunks,  │   │ (MD, JSON, Crash    │
│  nomic-embed-text)  │   │  Conversations)    │   │  Log Files)         │
└─────────────────────┘   └────────────────────┘   └─────────────────────┘
```

### Data Flow
1. User sends a message via React frontend.
2. **4-Stage Deterministic Agent Router** classifies intent in ~1ms (zero LLM tokens wasted).
3. For lore-related queries, the **Embedding Service** vectorizes the query and the **VectorStore** retrieves top-K relevant lore chunks via cosine similarity.
4. The selected tool (Dialogue Generator, Lore Checker, Crash Analyzer, or Balance Flagger) constructs a grounded system prompt with retrieved context.
5. **Ollama** generates a streaming response via SSE, displayed in real-time on the frontend.

---

## 3. Introduction to Core Capabilities

### 3.1 Lore Consistency Checker (Hero Feature)
Compares dialogue drafts against canonical lore documents:
- Identifies exact contradictions with line-by-line lore quotes.
- Provides structured **Claim vs. Actual Lore** contradiction cards.
- Cites source documents and passage numbers.

### 3.2 Lore Dialogue Generator
Generates in-character, canon-accurate NPC dialogue:
- Retrieves relevant lore passages via in-memory cosine similarity RAG.
- Formats output with bold speaker names, italicized stage directions, and lore citations.

### 3.3 Retrieval Confidence Telemetry
Transparent RAG quality indicator:
- **Similarity Score**: Average cosine similarity across retrieved chunks.
- **Coverage Metrics**: Number of chunks and unique source documents referenced.
- **Confidence Rating**: Visual High / Medium / Low indicator with actionable guidance.

### 3.4 Crash Log Analyzer
Parses raw stack traces from Unity and Godot:
- Extracts error patterns, affected systems, and call stacks deterministically.
- Generates root-cause diagnosis and step-by-step debugging guides.

### 3.5 Game Balance Outlier Flagger
Processes CSV or JSON weapon/item stats:
- Computes mean and standard deviation per numeric field.
- Identifies statistical outliers (|z-score| > 2.0).
- Provides specific numeric nerf/buff recommendations.

---

## 4. Model Introduction & Local Deployment Plan

### Models Used
| Model | Purpose | Size | VRAM |
|:---|:---|:---:|:---:|
| `llama3.1:8b` | Text generation (dialogue, analysis, checking) | 4.7 GB | ~4.5 GB |
| `nomic-embed-text` | Text embedding for RAG vector search | 274 MB | ~1.3 GB |

### Local Deployment Stack
- **Ollama** v0.3+ — Local LLM inference server (supports AMD ROCm).
- **MongoDB** — Local document database for conversations and lore chunks.
- **Node.js 18+** — Backend runtime.
- **Vite + React 18** — Frontend build and development server.

### Deployment Steps
```bash
# 1. Install Ollama and pull models
ollama pull llama3.1:8b
ollama pull nomic-embed-text

# 2. Start MongoDB locally
mongod --dbpath /data/db

# 3. Install dependencies and launch
cd npc-forge
npm install
npm run dev
```

---

## 5. Optimization for Inference Speed on AMD Radeon GPU

### ROCm Configuration
```bash
# Enable ROCm acceleration for AMD Radeon GPUs (RDNA 3 / RDNA 2)
export HSA_OVERRIDE_GFX_VERSION=11.0.0
export OLLAMA_NUM_PARALLEL=4
export OLLAMA_MAX_LOADED_MODELS=2
```

### Performance Optimizations Implemented

| Optimization | Description | Impact |
|:---|:---|:---|
| **VRAM Model Pinning** | `keep_alive: "10m"` keeps models resident in GPU VRAM | Eliminates cold-start model loading latency |
| **Concurrent Model Residency** | Both `llama3.1:8b` and `nomic-embed-text` loaded simultaneously | Zero model swap overhead during RAG queries |
| **Deterministic Router** | 4-stage regex/keyword classification (~1ms) | Zero LLM token waste for tool selection |
| **4-Level Embedding Fallback** | GPU Ollama → CPU Ollama → ONNX JS → TF-IDF | 100% uptime regardless of GPU/driver state |
| **Streaming SSE** | Token-by-token Server-Sent Events | Sub-second time-to-first-token |
| **Embedding Race Timeout** | 15ms timeout for embedding initialization | Prevents UI blocking on slow GPU warm-up |

### Performance Benchmarks (AMD Radeon RX 7900 XTX)
- **Time-to-First-Token (TTFT)**: < 800ms
- **Generation Velocity**: ~45-60 tokens/sec
- **Total VRAM Footprint**: ~5.8 GB for concurrent LLM + Embedding model

### 4-Level Embedding Fallback Ladder
| Level | Engine | Quality | Latency | Trigger |
|:---:|:---|:---:|:---:|:---|
| 0 | Ollama GPU (`nomic-embed-text`) | Excellent | ~50ms | Primary happy path |
| 1 | Ollama CPU | Excellent | ~500ms | GPU VRAM overflow |
| 2 | `@xenova/transformers` (ONNX JS) | Good | ~200ms | Ollama embedding error |
| 3 | Pure JS TF-IDF Keyword Matcher | Fair | ~5ms | Complete offline / service down |

---

## 6. Demo Video

**YouTube Link:** [https://youtu.be/6mcwPZwesng](https://youtu.be/6mcwPZwesng)

The demo video demonstrates:
1. The complete NPC Forge interface and feature set.
2. Live AI inference running locally on AMD Radeon GPU via Ollama + ROCm.
3. All 4 core agent tools: Lore Dialogue, Lore Consistency Check, Crash Log Analysis, and Balance Outlier Detection.
4. Real-time SSE streaming responses with Retrieval Confidence Telemetry.
5. Document management (upload, preview, paste) and conversation history.

---

## 7. Technology Stack Summary

| Layer | Technology |
|:---|:---|
| Frontend | React 18, Vite, Vanilla CSS (Custom dark glassmorphism design) |
| Backend | Node.js, Express, Mongoose (MongoDB) |
| AI Inference | Local Ollama REST API (`llama3.1:8b` + `nomic-embed-text`) |
| GPU Acceleration | AMD Radeon GPU via ROCm (`HSA_OVERRIDE_GFX_VERSION=11.0.0`) |
| Vector Search | In-memory cosine similarity with 768-dim embeddings |
| Storage | MongoDB local instance |
| Streaming | Server-Sent Events (SSE) |

---

*Built with ❤️ for the AMD AI DevMaster Hackathon 2026 by MD FAIZAN*

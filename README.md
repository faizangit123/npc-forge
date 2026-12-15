# ⚒️ NPC Forge

> **Offline, Local-First AI Co-Developer for Indie Game Developers**  
> *Built for AMD AI DevMaster Hackathon — Track 2: Development & Local Deployment of Private AI Agents*

**[Open the web client](https://npc-forge-client.vercel.app/)** · [Watch the walkthrough](https://youtu.be/6mcwPZwesng)

The hosted link opens the frontend. To generate dialogue and check it against your own lore, run the backend and local models described below.

---

## 💡 The Core Pitch

Indie game studios hold their most valuable intellectual property in draft lore, unreleased plot twists, crash logs, and balancing spreadsheets. Sending this data to cloud LLM APIs poses severe IP leakage and privacy risks.

**NPC Forge** is a 100% offline, local-first AI co-developer powered by **Ollama** (`llama3.1:8b` + `nomic-embed-text`) running locally on your machine (optimized for AMD Ryzen™ AI & Radeon™ GPUs via ROCm).

No cloud calls. No subscription fees. No data leaving your workstation.

---

## 🔥 Key Features

### 1. 🛡️ Lore Consistency Checker (Hero Feature)
Compares dialogue drafts against your canonical game lore (world history, faction dossiers, NPC profiles).
- Identifies exact contradictions with line-by-line quotes.
- Provides citations (`[Source: world-history.md, Passage 3]`).
- Outputs structured contradiction cards highlighting **Claim** vs. **Actual Lore**.

### 2. 📖 Lore Dialogue Generator
Generates in-character, canon-accurate NPC dialogue grounded in retrieved lore passages using in-memory cosine similarity RAG.

### 3. 📊 Retrieval Confidence Indicator (Transparency Card)
Provides instant visibility into RAG context quality:
- **Similarity Score**: Average cosine similarity across top retrieved chunks.
- **Chunks & Files**: Number of passages and unique source documents referenced.
- **Confidence Rating**: High / Medium / Low visual indicator bar.
- **Actionable Guidance**: Recommends importing additional lore if coverage is low.

### 4. 🐛 Crash Log Analyzer
Parses raw stack traces from **Unity** (`NullReferenceException`, missing AssetBundles) and **Godot** (`GDScript error`, `res://` paths).
- Extracts error patterns & call stacks deterministically.
- Generates root-cause diagnostics and step-by-step debugging guides.

### 5. ⚖️ Game Balance Outlier Flagger
Processes CSV or JSON weapon/item stats:
- Computes mean & standard deviation per numeric field.
- Identifies statistical outliers (`|z-score| > 2.0`).
- Provides specific numeric nerf/buff recommendations to restore game balance.

---

## 🏗️ Architecture & Stack

```
┌────────────────────────────────────────────────────────────────────────┐
│                        React 18 + Vite Frontend                        │
│               (Glass-morphism Dark UI, SSE Streaming)                  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / SSE (/api)
┌───────────────────────────────────▼────────────────────────────────────┐
│                        Express / Node.js Backend                       │
│                                                                        │
│  ┌──────────────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │ 4-Stage Agent Router │   │ 4-Level Embedder │   │ VectorStore    │  │
│  │ (Deterministic Rules)│   │ (GPU/CPU/JS/TF-IDF) │   │ (In-Memory RAG)│  │
│  └──────────────────────┘   └──────────────────┘   └────────────────┘  │
└──────────────┬────────────────────────┬─────────────────────┬──────────┘
               │                        │                     │
┌──────────────▼──────┐   ┌─────────────▼──────┐   ┌──────────▼──────────┐
│   Local Ollama API  │   │  Local MongoDB DB  │   │ Local Sample Corpus │
│ (llama3.1:8b /      │   │ (LoreDoc, Chunks,  │   │ (MD, JSON, Crash    │
│  nomic-embed-text)  │   │  Conversations)    │   │  Log Files)         │
└─────────────────────┘   └────────────────────┘   └─────────────────────┘
```

- **Frontend**: React 18, Vite, Vanilla CSS (Custom dark design system, micro-animations)
- **Backend**: Node.js, Express, Mongoose (MongoDB)
- **AI Inference**: Local Ollama REST API (`http://localhost:11434`)
- **Storage**: MongoDB local instance (`mongodb://localhost:27017/npc-forge`)

---

## 🎯 Agentic Tool Routing

Routing is **100% deterministic** (~1ms execution time, 0 LLM token waste):

1. **Stage 1 — File Attachment**: `.json`/`.csv` → Balance Flagger, `.log` → Crash Analyzer.
2. **Stage 2 — Structural Regex**: Stack frames, exception names, JSON schema validation.
3. **Stage 3 — Intent Keywords**: `"check"` / `"verify"` → Lore Checker, `"dialogue"` / `"speak"` → Lore Generator.
4. **Stage 4 — Score Resolution**: Highest score wins (threshold >= 50). Priority tie-breaking: `Crash > Balance > Lore Checker > Lore Dialogue`.

---

## 🛡️ Embedding Fallback Ladder

If an embedding provider is unavailable, the backend tries these alternatives in order. Search quality depends on the provider that responds.

| Level | Engine | Quality | Latency | Trigger |
|:---:|:---|:---:|:---:|:---|
| **0** | Ollama GPU (`nomic-embed-text`) | Excellent | ~50ms | Primary happy path |
| **1** | Ollama CPU | Excellent | ~500ms | GPU VRAM overflow |
| **2** | `@xenova/transformers` (ONNX JS) | Good | ~200ms | Ollama embedding error |
| **3** | Pure JS TF-IDF Keyword Matcher | Fair | ~5ms | Complete offline / service down |

---

## 🔴 AMD Radeon™ GPU & ROCm Acceleration

NPC Forge is optimized for local execution on **AMD Radeon™ GPUs** (RDNA™ 3 / RDNA™ 2 architectures) via ROCm:

```bash
# Enable ROCm acceleration for Ollama on AMD Radeon GPUs
export HSA_OVERRIDE_GFX_VERSION=11.0.0
export OLLAMA_NUM_PARALLEL=4
export OLLAMA_MAX_LOADED_MODELS=2

# Load models onto Radeon VRAM
ollama pull llama3.1:8b
ollama pull nomic-embed-text
```

### Latency & Performance Highlights:
- **Time-to-First-Token (TTFT)**: < 800ms
- **Generation Velocity**: ~45-60 tokens/sec on AMD Radeon™ RX 7900 XTX / GRE
- **VRAM Footprint**: ~5.8 GB total VRAM for concurrent LLM + Embedding model residency

---

## 🚀 Quick Start

### Prerequisites
1. **Node.js** v18+
2. **MongoDB** running locally (`mongodb://localhost:27017`)
3. **Ollama** installed locally (`http://localhost:11434`)
   ```bash
   ollama pull llama3.1:8b
   ollama pull nomic-embed-text
   ```

### Installation & Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Seed sample lore & test data**:
   ```bash
   npm run seed-demo
   ```

3. **Launch NPC Forge**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 🎮 Demo Guide

1. **Test Consistency Check**:
   > Paste: `"Verify dialogue: Archmage Seraphel survived the Sundering and now lives in Greenveil under the pseudonym Kael Ironfist."`
   - *Result*: The agent routes to **Lore Check** 🛡️, flags the contradiction (Seraphel died in 847 in the Sundering; Kael is a dwarf blacksmith born later), and displays citations with high retrieval confidence.

2. **Test Crash Analysis**:
   > Paste: Upload or paste `sample-unity-crash.txt`
   - *Result*: Routes to **Crash Analysis** 🐛, identifies `NullReferenceException` in `NPCDialogueSystem.cs`, and provides steps to fix missing `AssetBundle` preloading.

3. **Test Balance Review**:
   > Paste: Upload or paste contents of `sample-weapons.json`
   - *Result*: Routes to **Balance Review** ⚖️, computes z-scores, flags the `9999` damage sword, and recommends scaling damage to ~850.

---

## 👤 Author

**Md Faizan** — Solo Developer  
- GitHub: [@faizangit123](https://github.com/faizangit123)
- Track: AMD AI DevMaster Hackathon — Track 2

---

## 📄 License

MIT License. Designed & developed for the AMD AI DevMaster Hackathon.

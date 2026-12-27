# NPC Forge — Project Specification Document

> **AMD AI DevMaster Hackathon 2026 — Track 2: Development & Local Deployment of Private AI Agents**  
> **Author:** MD FAIZAN  
> **Demo Video:** [https://youtu.be/6mcwPZwesng](https://youtu.be/6mcwPZwesng)  
> **Repository:** [https://github.com/faizangit123/npc-forge](https://github.com/faizangit123/npc-forge)

---

## 1. Application Scenarios

**NPC Forge** is a local-first AI co-developer designed for indie game developers who need to:

- **Write lore-accurate NPC dialogue** grounded in their game's canonical world-building documents.
- **Audit dialogue drafts for lore contradictions** before shipping to production.
- **Debug Unity/Godot crash logs** with automated root-cause analysis.
- **Balance game item/weapon stats** using statistical outlier detection (z-score analysis).

### Target Users
- Solo indie game developers and small studios (1–10 person teams).
- Game narrative designers managing large lore bibles (50+ pages of world history, faction dossiers, NPC profiles).
- QA engineers processing crash logs and balance spreadsheets.

### Why Offline Matters
Use the local client with local Ollama and MongoDB for private work. Installation downloads dependencies and models. The hosted client forwards requests to a remote API. Keep confidential material out of the hosted demo.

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
│  │ 4-Stage Agent Router │   │ Embedding Search │   │ VectorStore    │  │
│  │ (Deterministic Rules)│   │ (Ollama/keyword) │   │ (In-Memory RAG)│  │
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
2. **4-Stage Deterministic Agent Router** classifies intent without calling an LLM.
3. For lore-related queries, the **Embedding Service** vectorizes the query and the **VectorStore** retrieves top-K relevant lore chunks via cosine similarity.
4. The selected tool (Dialogue Generator, Lore Checker, Crash Analyzer, or Balance Flagger) constructs a grounded system prompt with retrieved context.
5. Express sends server-sent events. Lore checks validate a structured answer before displaying it. Other tools stream tokens. The final `done` event confirms that the reply was saved.

---

## 3. Introduction to Core Capabilities

### 3.1 Lore Consistency Checker (Hero Feature)
Compares dialogue drafts against canonical lore documents:
- Checks a draft against retrieved passages and verifies the quoted text before showing a verdict.
- Provides structured **Claim vs. Actual Lore** contradiction cards.
- Cites source documents and passage numbers.

### 3.2 Lore Dialogue Generator
Generates in-character, canon-accurate NPC dialogue:
- Retrieves relevant lore passages via in-memory cosine similarity RAG.
- Formats output with bold speaker names, italicized stage directions, and lore citations.

### 3.3 Retrieval Confidence Telemetry
Transparent RAG quality indicator:
- **Similarity Score**: Highest cosine similarity among retrieved passages.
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
- **Ollama** with embedding and structured output support — Local LLM inference server (supports AMD ROCm).
- **MongoDB** — Local document database for conversations and lore chunks.
- **Node.js 20.x (20.19+) or 22.12+** — Backend runtime.
- **Vite + React 18** — Frontend build and development server.

### Deployment Steps

Start Ollama and a local MongoDB service. In the application directory run the following commands.

```bash
npm ci
ollama pull llama3.1:8b
ollama pull nomic-embed-text
npm run dev
```

Wait for [API health](http://127.0.0.1:3000/api/health). Check that `mongodb` is `connected` and both `ollama.available` and `ollama.embeddingAvailable` are true. These fields report model installation. The first request can still take time to load the weights. Without MongoDB at startup, chats and uploads are temporary.

For sample data, leave both servers running and run `npm run seed-demo` in a second terminal in the same directory. Identical files are skipped. Open or refresh [NPC Forge](http://localhost:5173).

## 5. Optimization for Inference Speed on AMD Radeon GPU

On supported systems Ollama can use Radeon hardware via ROCm. Use `ollama ps` during generation to inspect placement. The app requests ten minutes of residency for both models. Cold starts and swaps can still occur when memory is limited.

The router uses attachment types, input structure and keyword scores. The server keeps the passage index in memory and sends streaming responses as tokens arrive.

### Search fallback

Ollama computes embeddings on available hardware. If an embedding fails or exceeds 90 seconds, search falls back to word frequencies. Searches also use words for passages with missing or incompatible vectors. The next request tries Ollama again. Generating an answer still requires the configured language model.

### Historical results reported for the AMD Radeon RX 7900 XTX

The original submission reported less than 800 ms to first token, 45–60 tokens per second and about 5.8 GB VRAM. These figures depend on hardware, available memory, workload and model residency. They do not represent a benchmark of this revision.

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
| GPU Acceleration | AMD Radeon GPU via ROCm on supported systems |
| Vector Search | In-memory cosine similarity with 768-dim embeddings |
| Storage | MongoDB local instance |
| Streaming | Server-Sent Events (SSE) |

---

*Built with ❤️ for the AMD AI DevMaster Hackathon 2026 by MD FAIZAN*

# ⚒️ NPC Forge

> **Offline, Local-First AI Co-Developer for Indie Game Developers**  
> *Built for AMD AI DevMaster Hackathon — Track 2: Development & Local Deployment of Private AI Agents*

**[Open the web client](https://npc-forge-client.vercel.app/)** · [Watch the walkthrough](https://youtu.be/6mcwPZwesng)

Use the local client with local Ollama and MongoDB for private work. Installation downloads dependencies and models. The hosted client forwards requests to a remote API. Keep confidential material out of the hosted demo.

---

## 💡 The Core Pitch

Indie game studios hold their most valuable intellectual property in draft lore, unreleased plot twists, crash logs, and balancing spreadsheets. Sending this data to cloud LLM APIs poses severe IP leakage and privacy risks.

**NPC Forge** is a local-first AI co-developer powered by **Ollama** (`llama3.1:8b` + `nomic-embed-text`) running locally on your machine (optimized for AMD Ryzen™ AI & Radeon™ GPUs via ROCm).

The local client uses system fonts and the API listens on loopback by default.

---

## 🔥 Key Features

### 1. 🛡️ Lore Consistency Checker (Hero Feature)
Compares dialogue drafts against your canonical game lore (world history, faction dossiers, NPC profiles).
- Checks a draft against retrieved passages and verifies the quoted text before showing a verdict.
- Provides citations (`[Source: world-history.md, Passage 3]`).
- Outputs structured contradiction cards highlighting **Claim** vs. **Actual Lore**.

### 2. 📖 Lore Dialogue Generator
Generates in-character, canon-accurate NPC dialogue grounded in retrieved lore passages using in-memory cosine similarity RAG.

### 3. 📊 Retrieval Confidence Indicator (Transparency Card)
Provides instant visibility into RAG context quality:
- **Similarity Score**: Highest cosine similarity among retrieved passages.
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
│  │ 4-Stage Agent Router │   │ Embedding Search │   │ VectorStore    │  │
│  │ (Deterministic Rules)│   │ (Ollama/keyword)  │   │ (In-Memory RAG)│  │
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

The router scores each tool without calling a language model.

1. **Stage 1 — File Attachment**: `.json`/`.csv` → Balance Flagger, `.log` → Crash Analyzer.
2. **Stage 2 — Structural Regex**: Stack frames, exception names, JSON schema validation.
3. **Stage 3 — Intent Keywords**: `"check"` / `"verify"` → Lore Checker, `"dialogue"` / `"speak"` → Lore Generator.
4. **Stage 4 — Score Resolution**: Scores below 40 default to dialogue. Close scores use tool priority.

---

## Lore retrieval

Ollama computes embeddings on available hardware. If an embedding fails or exceeds 90 seconds, search falls back to word frequencies. Searches also use words for passages with missing or incompatible vectors. The next request tries Ollama again. Generating an answer still requires the configured language model.

## AMD Radeon and ROCm

On supported systems Ollama can use Radeon hardware via ROCm. Use `ollama ps` during generation to inspect placement. The app requests ten minutes of residency for both models. Cold starts and swaps can still occur when memory is limited.

## 🚀 Quick Start

Use Node.js 20.19+ on the 20.x line or Node.js 22.12+ with npm. Development and testing used Node.js 24. The npm workspaces install React, Vite, Express, Mongoose, Multer and their dependencies from the lockfile.

Start Ollama and a local MongoDB service. For a fresh checkout, run these commands.

```bash
git clone https://github.com/faizangit123/npc-forge.git
cd npc-forge
npm ci
ollama pull llama3.1:8b
ollama pull nomic-embed-text
npm run dev
```

Wait for [API health](http://127.0.0.1:3000/api/health). Check that `mongodb` is `connected` and both `ollama.available` and `ollama.embeddingAvailable` are true. These fields report model installation. The first request may take several minutes to load the models. The server allows up to five minutes for generation after retrieval. Without MongoDB at startup, chats and uploads are temporary.

For sample data, leave both servers running and run `npm run seed-demo` in a second terminal in the same directory. Identical files are skipped. Open or refresh [NPC Forge](http://localhost:5173).

To change service URLs, model names or the permitted web origin, copy `server/.env.example` to `server/.env` and edit it. Use port 3000 with the default proxy. The optional `FRONTEND_URL` must match the browser origin exactly. The API has no user authentication. Keep it local.

### Verification

- `npm test` runs isolated regression tests with test doubles.
- `npm run build` produces the client in `client/dist`.
- `npm run test:live` uses the default local models and a unique temporary MongoDB database. Set `TEST_MONGO_PORT` or `OLLAMA_BASE_URL` in your shell for other ports. The test removes its own database on exit.

## 🎮 Demo Guide

1. **Check the poster example**
   > Check this draft against the lore: Kael lost his right hand at Ashen Gate.

   Expand the citations and check `npc-profiles.md`. Kael lost his **left** hand. If the checker cannot verify a quotation, it reports insufficient evidence.

2. **Test crash analysis**

   Attach `sample-data/crash-logs/sample-unity-crash.txt`. Check that the trace includes `NPCDialogueSystem.cs` at line 47.

3. **Test balance review**

   Attach `sample-data/balance/sample-weapons.json`. Look for the World Splitter Greatsword and its 9999 damage value in the outlier table.

---

## 👤 Author

**Md Faizan** — Solo Developer  
- GitHub: [@faizangit123](https://github.com/faizangit123)
- Track: AMD AI DevMaster Hackathon — Track 2

---

## 📄 License

MIT License. Designed & developed for the AMD AI DevMaster Hackathon.

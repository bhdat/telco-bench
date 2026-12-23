# telco-bench

[![CI](https://github.com/bhdat/telco-bench/actions/workflows/ci.yml/badge.svg)](https://github.com/bhdat/telco-bench/actions/workflows/ci.yml)

> An open, carrier-grade benchmark evaluating LLMs on real-world Telecommunications, Datacom, and Infrastructure Security engineering.

`telco-bench` measures practical engineering reliability of frontier and open-weight LLMs across real carrier network operations—not textbook trivia.

---

## Why `telco-bench`?

Most AI benchmarks evaluate general software engineering or academic multiple-choice questions. Carrier network engineering demands deterministic accuracy on routing protocols, RFC/3GPP standards, configuration safety, and root-cause analysis where a single hallucinated command can cause a regional outage or expose control-plane security.

`telco-bench` is designed from 14+ years of carrier-grade network architecture, datacom, and infrastructure security experience to answer a practical question: **Which LLMs can network engineers and operators actually trust in production workflows?**

---

## 5 Engineering Domains (100 Points)

`v0.1` consists of **50 curated real-world tasks** (10 tasks per domain, expanding to 150–200 tasks in `v1.0`):

| Code | Domain | Weight | Representative Tasks |
| :--- | :--- | :---: | :--- |
| `D1` | **IP/MPLS, Routing & SRv6** | 20% | BGP/OSPF/IS-IS troubleshooting, route leak & loop RCA, TI-LFA calculation, SRv6 Locator/uSID design, MPLS LDP/RSVP-TE migration |
| `D2` | **Datacom, Fixed & Access Networks** | 20% | GPON/XGS-PON, BNG/BRAS, Metro Ethernet, EVPN-VXLAN, MTU/QoS/oversubscription math, access network incident analysis |
| `D3` | **3G/4G/5G Core & Carrier Standards** | 20% | 5G SA SBA (AMF/SMF/UPF), CUPS, Network Slicing, 3GPP & IETF RFC verification (anti-hallucination traps) |
| `D4` | **Telecom Infrastructure Security** | 20% | Control-plane hardening (RPKI/ROV, BGPsec, CoPP, uRPF), border ACL/firewall auditing, DDoS mitigation, Zero-Trust for network devices |
| `D5` | **NetOps, YANG & Automated Troubleshooting** | 20% | NETCONF/YANG validation, Python/YAML/Ansible verification scripts, syslog & `show` output RCA |

---

## Evaluation Architecture

Every `telco-bench` run executes a reproducible, static-verification pipeline (zero connections to live network equipment), and **every benchmark task is required to include a Mermaid topology/measurement diagram** (`diagram` field in YAML):

```mermaid
flowchart LR
    DS["Dataset YAML (50 tasks, 5 domains)<br/>+ Canary + Mandatory Diagram + SHA-256"] --> VAL["Validator<br/>(Zod Schema & Unique ID)"]
    VAL --> RUN["Runner<br/>(temp=0, System Prompt, Pass^k)"]

    RUN --> P1["OpenAI / OpenRouter<br/>Ollama / vLLM (Local)"]
    RUN --> P2["Anthropic API<br/>(Claude)"]
    RUN --> P3["Google Gemini API<br/>(Gemini)"]

    P1 & P2 & P3 --> EV{"Hybrid Scoring"}

    EV -->|"50% (25 tasks)"| E1["Deterministic<br/>(JSON / Regex / Exact)"]
    EV -->|"24% (12 tasks)"| E2["Config-Check<br/>(Must-Have / SAFETY_FAIL)"]
    EV -->|"26% (13 tasks)"| E3["Rubric Checklist<br/>(Binary Yes/No via Judge)"]

    E1 & E2 & E3 --> AGG["Aggregator<br/>(5 Domains x 20%, Pass^k, Latency, Tokens)"]
    AGG --> OUT1["Terminal Table"]
    AGG --> OUT2["results/*.json<br/>(Verified Run + SHA-256)"]
    OUT2 --> OUT3["v0.1-leaderboard.md<br/>(README & Blog)"]
```

---

## Scoring & Measurement Integrity

### Hybrid Deterministic Scoring
- **`deterministic` (50% — 25 tasks)**: Code-graded exact technical values, RFC numbers, MTU/overhead calculations, or schema-validated JSON/YAML/YANG outputs. Zero judge bias.
- **`config-check` (24% — 12 tasks)**: Static policy verifier enforcing `must-have` safeguards and `must-not-have` anti-patterns. Any critical security or outage-inducing pattern triggers **`SAFETY_FAIL`** (0 points + explicit safety flag).
- **`rubric` (26% — 13 tasks)**: Binary (`Yes/No`) expert checklists for architecture and complex RCA tasks, graded transparently per criterion via a configured judge model (`--judge-provider` + `--judge-model`).

### 4 Integrity Safeguards
1. **Anti-Contamination**: Public evaluation set (`datasets/v0.1/public/`) paired with a private holdout set, plus embedded `telco-bench-canary` strings in every task file.
2. **Reproducibility**: Locked `temperature: 0`, standardized system prompt, dataset SHA-256 hash recorded in every result JSON, and **`Pass^3`** stability tracking.
3. **Execution Safety**: Static verification only—no generated configs are executed against live network devices; unsafe outputs are isolated via `SAFETY_FAIL`.
4. **Verified Runs & Dual Licensing**: Official leaderboard entries require runner-generated JSON logs with matching dataset SHA-256 hashes.

---

## Quick Start

> **Note:** `telco-bench` is currently in pre-release `v0.1.0` development (not yet published to npm). Requires **Node.js >= 22** and **pnpm**.

```bash
# 1. Clone, install dependencies, and build the CLI
git clone https://github.com/bhdat/telco-bench.git
cd telco-bench
pnpm install
pnpm build

# 2. Validate all 50 YAML benchmark tasks
pnpm validate

# 3. Run benchmark against a Cloud API or Local LLM (Ollama / vLLM)
#    Note: pass --judge-provider & --judge-model to score the 13 rubric tasks.
node dist/cli.js run --provider openai --model gpt-5 --judge-provider anthropic --judge-model claude-sonnet-4-5 --out results/gpt-5.json
node dist/cli.js run --provider openai --base-url http://localhost:11434/v1 --model qwen3:32b --judge-provider anthropic --judge-model claude-sonnet-4-5 --out results/qwen3.json

# 4. Generate a Markdown leaderboard from result JSON files
node dist/cli.js report results/ --format markdown > results/v0.1-leaderboard.md
```

---

## Documentation

Design and specification documents are indexed in [`docs/INDEX.md`](./docs/INDEX.md):
- [`012-prd-and-positioning.md`](./docs/012-prd-and-positioning.md) — Product positioning & strategy
- [`013-benchmark-taxonomy-and-scoring.md`](./docs/013-benchmark-taxonomy-and-scoring.md) — 5-domain taxonomy, hybrid scoring & integrity safeguards
- [`014-architecture-and-mvp-roadmap.md`](./docs/014-architecture-and-mvp-roadmap.md) — Technical architecture & 2-week MVP roadmap
- [`015-technical-specification.md`](./docs/015-technical-specification.md) — Detailed technical specification (Schema, Providers, Evaluators & CLI)

---

## License

`telco-bench` uses a **Dual License** (see [`LICENSE`](./LICENSE)):
- **Source code** (CLI, runner, evaluators, reporters): [MIT License](./LICENSE)
- **Datasets** (`datasets/`): [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) — attribution required: *Bui Huu Dat / telco-bench*

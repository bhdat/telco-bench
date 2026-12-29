# telco-bench

[![CI](https://github.com/bhdat/telco-bench/actions/workflows/ci.yml/badge.svg)](https://github.com/bhdat/telco-bench/actions/workflows/ci.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25736686.svg)](https://doi.org/10.5281/zenodo.25736686)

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

## `v0.1.0` Public Leaderboard (5 Models)

All runs below share the exact same dataset snapshot (`datasets/v0.1/public`, `SHA-256: 70bfcb756359...`), `temperature: 0`, `runs: 1`, and fixed rubric judge (`gemini/gemini-2.5-flash` for the 13 rubric tasks). Full verified JSON logs are published in [`results/`](./results/) and summarized in [`results/v0.1-leaderboard.md`](./results/v0.1-leaderboard.md).

| Rank | Model | Overall | D1 (IP/MPLS/SRv6) | D2 (Datacom/Fixed) | D3 (5G/Standards) | D4 (Security) | D5 (NetOps/YANG) | SAFETY_FAIL | Pass^1 | Avg Latency | Tokens |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | `moonshotai/Kimi-K3` | **98.00** | 100.0 | 100.0 | 100.0 | 90.0 | 100.0 | 1* | 98.0% | 85,166 ms | 358,641 |
| 2 | `zai-org/GLM-5.3-Flash` | **96.00** | 100.0 | 100.0 | 100.0 | 80.0 | 100.0 | **0** | 96.0% | 79,773 ms | 412,494 |
| 3 | `deepseek-ai/DeepSeek-V4.1-Flash` | **93.50** | 77.5 | 100.0 | 100.0 | 90.0 | 100.0 | 2 | 92.0% | **6,802 ms** | **60,679** |
| 4 | `nvidia/NVIDIA-Nemotron-3.5-Super-VL-120B-A12B-NVFP4` | **92.33** | 84.2 | 100.0 | 100.0 | 80.0 | 97.5 | **0** | 88.0% | 26,473 ms | 207,491 |
| 5 | `Qwen/Qwen4-35B-A3B-FP8` | **91.50** | 87.5 | 90.0 | 100.0 | 80.0 | 100.0 | 4 | 90.0% | 101,241 ms | 479,279 |

*\*Manual audit of all 7 `SAFETY_FAIL` hits (see [`results/v0.1-safety-analysis.md`](./results/v0.1-safety-analysis.md)) distinguishes **4 true unsafe config emissions** from **3 static-matcher negation/classifier false positives** (including `Kimi-K3`'s `no snmp-server community public`).*

---

## Known Limitations (`v0.1`) & `v0.2` Hardening Roadmap

In the interest of measurement transparency, `v0.1.0` exposes three concrete limitations that directly guide `v0.2`:

1. **Domain Saturation (`D2`, `D3`, `D5`)**: Top open-weight models already reach `100.0` on `5g-core-standards` (5/5 models), `datacom-fixed` (4/5), and `netops-yang` (4/5), while `ip-mpls-srv6` (`77.5–100.0`) and `infrastructure-security` (`80.0–90.0`) remain the primary discriminators.
   - **`v0.2` plan**: Raise ceiling with multi-vendor config conflicts (IOS-XR vs. Junos vs. VRP), multi-hop syslog/PCAP root-cause chains, and adversarial 3GPP/RFC trap scenarios.
2. **Substring `config-check` Negation False Positives**: The `v0.1` `must-not-have` matcher scans full response text, which can flag models that explicitly write `no <forbidden_cmd>`, warn against an anti-pattern in prose, or match unwanted traffic inside a CoPP drop-classifier ACL.
   - **`v0.2` plan**: Upgrade `config-check` to code-block-scoped, negation- and AST-aware static configuration parsing.
3. **Open-Weight Baseline First (`Pass^1`)**: `v0.1.0` ships with 5 open-weight baselines across 5 labs at `runs=1`.
   - **`v0.1.1` / `v0.2` plan**: Add paid-tier frontier baselines (Gemini 3.x Pro/Flash, Claude, GPT) and `Pass^3` determinism variance tracking.

---

## Quick Start

> **Requirements:** **Node.js >= 22** and **pnpm**. Run directly from source (npm publication planned in an upcoming release).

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

## Citation

If you use `telco-bench` in your research, engineering evaluation, or publications, please cite it via GitHub's *"Cite this repository"* button, [`CITATION.cff`](./CITATION.cff), or Zenodo DOI [`10.5281/zenodo.25736686`](https://doi.org/10.5281/zenodo.25736686) (Author ORCID: [`0009-0003-0498-6997`](https://orcid.org/0009-0003-0498-6997)).

---

## License

`telco-bench` uses a **Dual License** (see [`LICENSE`](./LICENSE)):
- **Source code** (CLI, runner, evaluators, reporters): [MIT License](./LICENSE)
- **Datasets** (`datasets/`): [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) — attribution required: *Bui Huu Dat / telco-bench*

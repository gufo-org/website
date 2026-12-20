---
title: "Quickstart"
summary: "Go from a fresh machine to a first answer over the OpenAI API in five steps, with Qwen4 35B-A3B, a model that needs about 40 GiB of free memory."
source: "docs/quickstart.md"
---

Go from a fresh machine to a first answer over the OpenAI API in five steps,
with Qwen4 35B-A3B, a model that needs about 40 GiB of free memory.

## 1. Install Gufo

[Prepare the host](/docs/0.44.0/install/host), then install Gufo with one of the
[install methods](/docs/0.44.0/install). The commands below assume `gufo` is on
your `PATH`; in the [container](/docs/0.44.0/install/container), run them inside
`gufo-runtime`.

## 2. Check the setup

```sh
gufo diagnose
```

It checks the drivers, device permissions and memory settings, and says what
to fix. Continue when it reports no errors; see
[troubleshooting](/docs/0.44.0/troubleshooting#check-the-setup) otherwise.

## 3. Download a model

```sh
gufo model install qwen4-35b-a3b-q4
```

This fetches the model and its DFlash2 drafter, about 37 GB, into
`~/.local/share/gufo/models`, checks every file and prints the drafter's
path. On a machine with less than 64 GiB of memory, pick a model that fits
from [models](/docs/0.44.0/models#memory) instead.

## 4. Chat in the terminal

```sh
DFLASH=~/.local/share/gufo/models/qwen4-35b-a3b-q4/Qwen4-35B-A3B-DFlash2-Q4_K_M.gguf
gufo chat --model qwen4-35b-a3b-q4 --speculative dflash2 --dflash-model "$DFLASH"
```

**DFlash2** runs a small drafter that guesses several tokens ahead while the
model checks every guess, so the answers are the same, only faster.

## 5. Serve it

```sh
gufo serve --port 8080 llm --model qwen4-35b-a3b-q4 --served-model-name qwen \
  --speculative dflash2 --dflash-model "$DFLASH"
```

Wait until `/ready` answers 200, then send a request:

```sh
curl -s http://127.0.0.1:8080/ready
curl -s http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model": "qwen", "messages": [{"role": "user", "content": "Hello"}]}'
```

Any OpenAI client works with `base_url` set to `http://127.0.0.1:8080/v1`.

> **Warning:** Gufo has no authentication. Keep it on localhost, or read
> [exposure](/docs/0.44.0/server#exposure) before you open the port to other machines.

## Next steps

- [Models](/docs/0.44.0/models): pick the model and class that suit your machine.
- [Server](/docs/0.44.0/server): tools, structured output, reasoning and the other APIs.
- [Cache](/docs/0.44.0/cache): make long conversations and coding agents fast.
- [LoRA and steering](/docs/0.44.0/lora): adapt a model at run time.

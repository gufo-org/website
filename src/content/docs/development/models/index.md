---
title: "Models"
summary: "These are the official models: the ones Gufo releases build in and the maintainers test on AMD Strix Halo. Each page lists the files to download, how to run the model and what speed to expect."
source: "docs/models/README.md"
---

These are the official models: the ones Gufo releases build in and the
maintainers test on AMD Strix Halo. Each page lists the files to download, how
to run the model and what speed to expect.

<!-- BEGIN GENERATED MODEL TABLE -->
| Model | Weights / supported inputs | Guide |
| --- | --- | --- |
| DeepSeek V4.1 Flash | Flash 1214 UD-IQ2_XXS or UD-Q2_K_XL GGUF, streamed experts; text and images | [Usage](/docs/development/models/deepseek-v4.1-flash) |
| EmbeddingGemma 2 | BF16 safetensors; text/image to embeddings | [Usage](/docs/development/models/embeddinggemma-2) |
| Inkling 2 Mini | Unsloth UD-Q4_K_XL GGUF; text/images | [Usage](/docs/development/models/inkling-2-mini) |
| Loom packages | loom-fun packages: GGUF models on AMD Loom kernels | [Usage](/docs/development/models/loom) |
| MiniMax H3 FL2VA | Pinned safetensors; text to audiovisual output | [Presets and usage](/docs/development/models/minimax-h3) |
| Qwen-Image-2.1 | BF16 safetensors; generation and image editing | [Usage](/docs/development/models/qwen-image-2.1) |
| Qwen3-ASR 1.7B | BF16 safetensors; audio to text | [Usage](/docs/development/models/qwen3-asr) |
| Qwen3-Reranker 0.6B | BF16 safetensors; query and text documents to relevance scores | [Usage](/docs/development/models/qwen3-reranker-0.6b) |
| Qwen3-TTS 12Hz 1.7B | BF16 safetensors; text/reference audio to speech | [Voice modes](/docs/development/models/qwen3-tts) |
| Qwen3.8 27B | Q4/Q8 GGUF; text/images | [Usage and modes](/docs/development/models/qwen3.8-27b) |
| Qwen3.8 Flash-Next | Sharded Q4 GGUF; text/images | [Usage and modes](/docs/development/models/qwen3.8-flash-next) |
| Qwen4 35B-A3B | Sharded Q4/Q8 GGUF; text/images | [Usage](/docs/development/models/qwen4-35b-a3b) |
| YuE2 3B | BF16 safetensors and an FP32 Oobleck decoder; style and lyrics to a 48 kHz stereo song with an ABC score | [Usage](/docs/development/models/yue2) |
<!-- END GENERATED MODEL TABLE -->

Install a model's weights with `gufo model install <id>`, as each page shows;
see [model files](#model-files).
Every speed on these pages was measured on Strix Halo with 128 GB of memory,
on the date given next to it.

Community extensions add other models and variants; see
[extensions](/docs/development/extensions).

## Model files

Extensions can pin weights by Hugging Face revision, file size and SHA-256.
`gufo model` downloads those weights and checks each file:

```sh
gufo model list                   # every model and the extension that offers it
gufo model install qwen3-asr      # download it
gufo model install loom-fun/<name>   # an extension resolves the repository
gufo transcribe --model qwen3-asr --audio speech.wav
gufo model update                 # move to the files extensions pin now
gufo model remove qwen3-asr
gufo model clean                  # list what no installed model needs
```

`gufo model list --registry` adds the models of [registry](/docs/development/extensions)
extensions you have not installed, read with Git from each reviewed commit
without building it. A model without a size pins no download; pass its weights'
path to `--model`. `--json` reports `extensionStatus` and `downloadable`.

Pass an installed model's ID to `--model`; a path still works for weights you
download yourself. `install` also fetches a model's default companions, such as
an image projector or a draft model, and prints their paths. `--component ROLE`
adds an optional one.

Downloads run over 16 parallel connections (`--connections`), resume after an
interruption and reuse files already in the Hugging Face cache. Models live in
`$GUFO_MODELS_DIR`, else `$XDG_DATA_HOME/gufo/models`; models that share a file
store it once.

A Hugging Face token is optional. Set `HF_TOKEN`, or run `hf auth login`, for
gated models and higher rate limits; Gufo sends it only to Hugging Face, never
to the download servers it redirects to. `HF_ENDPOINT` selects a mirror; see
[proxies and certificates](/docs/development/cli#proxies-and-certificates).

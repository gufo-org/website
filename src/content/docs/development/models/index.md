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
see [model files](/docs/development/install#model-files).
Every speed on these pages was measured on Strix Halo with 128 GB of memory,
on the date given next to it.

Community extensions add other models and variants; see
[extensions](/docs/development/extensions).

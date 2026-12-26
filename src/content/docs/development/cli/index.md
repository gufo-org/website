---
title: "Command line"
summary: "The gufo command serves models over HTTP, runs them in the terminal, and measures and checks your setup. These pages cover the commands and the options you'll reach for most; gufo <command> --help lists every option."
source: "docs/cli/README.md"
anchors: {"serving":"/docs/development/cli/serve","modalities":"/docs/development/cli/serve#modalities","server-options":"/docs/development/cli/serve#server-options","scheduling-and-limits":"/docs/development/cli/serve#scheduling-and-limits","two-machines":"/docs/development/cli/serve#two-machines","cache":"/docs/development/cli/serve#cache","diagnostics":"/docs/development/cli/serve#diagnostics","text-model-options":"/docs/development/cli/text","model-and-memory":"/docs/development/cli/text#model-and-memory","prompt-input":"/docs/development/cli/text#prompt-input","adapters":"/docs/development/cli/text#adapters","sampling":"/docs/development/cli/text#sampling","reasoning":"/docs/development/cli/text#reasoning","speculative-decoding":"/docs/development/cli/text#speculative-decoding","other-modalities":"/docs/development/cli/modalities","speech-in-the-terminal":"/docs/development/cli/modalities#speech-in-the-terminal","video-in-the-terminal":"/docs/development/cli/modalities#video-in-the-terminal","measuring":"/docs/development/cli/measure","hardware-diagnostics":"/docs/development/cli/measure#hardware-diagnostics","model-files-and-downloads":"/docs/development/cli/models","when-models-download":"/docs/development/cli/models#when-models-download","cleaning-model-files":"/docs/development/cli/models#cleaning-model-files","proxies-and-certificates":"/docs/development/cli/models#proxies-and-certificates"}
---

The `gufo` command serves models over HTTP, runs them in the terminal, and
measures and checks your setup. These pages cover the commands and the options
you'll reach for most; `gufo <command> --help` lists every option.

- [Serving](/docs/development/cli/serve): `gufo serve`, its modalities and the server options.
- [Text model options](/docs/development/cli/text): model, memory, adapters, sampling, reasoning
  and speculative decoding for `serve llm`, `chat` and `prompt`.
- [Other modalities](/docs/development/cli/modalities): embeddings, speech, images, video,
  reranking and decisions.
- [Measuring](/docs/development/cli/measure): `gufo bench`, `gufo eval` and `gufo diagnose`.
- [Model files and downloads](/docs/development/cli/models): cleaning the model directory,
  proxies and certificates.

## Commands

| Command | What it does |
| --- | --- |
| `gufo serve` | Starts the [OpenAI-compatible server](/docs/development/server) for one model. |
| `gufo chat` | Holds a conversation with a text model in the terminal. |
| `gufo prompt` | Answers one prompt and exits; reads standard input when piped. |
| `gufo transcribe` | Transcribes an audio file, or live audio with `--live`. |
| `gufo speak` | Synthesizes speech, or answers in speech with models that support it. |
| `gufo video` | Generates a video with [MiniMax H3](/docs/development/models/minimax-h3). |
| `gufo decide` | Answers decision requests from a file or standard input. |
| `gufo bench` | Measures prefill and decode speed of a model. |
| `gufo eval` | Grades a running server on a fixed set of questions. |
| `gufo diagnose` | Checks drivers, permissions and memory; see [troubleshooting](/docs/development/troubleshooting). |
| `gufo extension` | Builds and manages [extension modules](/docs/development/extensions#modules). |
| `gufo model` | Downloads and manages the [model weights](/docs/development/models#model-files) extensions offer. |

Every command accepts `--help`; `gufo --version` prints the version and the
built-in extensions. Unknown options and invalid
combinations are errors, never silently ignored.

## Shell completion

Installing Gufo also installs completions for bash, zsh and fish, so Tab
completes commands, options and file names. Open a new shell after installing.
Bash needs the `bash-completion` package. Options that only an extension adds,
such as `--npu`, and model IDs aren't completed. There are no completions on
Windows.

If you built from source into a prefix your shell doesn't search, such as
`~/gufo`, load the file yourself:

```sh
source ~/gufo/share/bash-completion/completions/gufo             # ~/.bashrc
fpath=(~/gufo/share/zsh/site-functions $fpath)                   # ~/.zshrc, before compinit
source ~/gufo/share/fish/vendor_completions.d/gufo.fish          # ~/.config/fish/config.fish
```

## Environment variables

Options on the command line win over these.

| Variable | Effect |
| --- | --- |
| `GUFO_MODELS_DIR` | The [model directory](/docs/development/models#model-files). Default: `$XDG_DATA_HOME/gufo/models`, `~/.local/share/gufo/models` when unset, `%LOCALAPPDATA%\gufo\models` on Windows. |
| `GUFO_EXTENSIONS_DIR` | Where `gufo extension` keeps installed [modules](/docs/development/extensions#modules). Default: `$XDG_DATA_HOME/gufo/extensions`, like the model directory. |
| `GUFO_EXTENSION_REGISTRY` | The registry index `gufo extension` reads: a URL or a local file. Default: the [official registry](https://github.com/gufo-org/gufo-extension). |
| `GUFO_SDK_DIR` | The extension SDK used to build modules, when it isn't installed beside `gufo`. |
| `XDG_CACHE_HOME` | The root of Gufo's caches, such as the model file digests, under `gufo/`. Default: `~/.cache`; `%LOCALAPPDATA%` on Windows. |
| `HF_TOKEN`, `HF_ENDPOINT` | The Hugging Face token `gufo model` sends for gated models and higher rate limits (else the one `hf auth login` saved), and a mirror to download from. |
| `HTTPS_PROXY`, `NO_PROXY`, `SSL_CERT_FILE` | Proxies and certificates for downloads; see [model files and downloads](/docs/development/cli/models). |
| `HOST`, `PORT` | The address and port `gufo serve` listens on when `--host` and `--port` aren't given. |
| `GUFO_FFMPEG`, `GUFO_FFPROBE` | The `ffmpeg` and `ffprobe` programs used to decode audio and video and to write video files, when they aren't the ones Gufo was built with. |
| `NO_COLOR` | Prints the banner without colors. |

---
title: "Gufo documentation"
summary: "Gufo is an open-source inference engine for AMD Ryzen AI machines (Strix Halo, Gorgon Halo, Strix Point and Gorgon Point) that serves language and vision, embedding, reranking, speech recognition, speech synthesis, image, video and music models over OpenAI-compatible APIs. These pages explain how to install it, run models, and extend it with your own."
source: "docs/README.md"
---

Gufo is an open-source inference engine for AMD Ryzen AI machines (Strix
Halo, Gorgon Halo, Strix Point and Gorgon Point) that serves language and
vision, embedding, reranking, speech recognition, speech synthesis, image,
video and music models over OpenAI-compatible APIs. These pages explain how to
install it, run models, and extend it with your own.

## Get started

1. [Quickstart](/docs/0.46.0/quickstart): from a fresh machine to a first answer in
   four steps.
2. [Install](/docs/0.46.0/install): prepare the host, then use the container,
   the Debian or Arch Linux package, Nix, a build from source or Windows.
3. [Models](/docs/0.46.0/models): the classes, the memory each model needs, the
   files to download and the speed to expect.
4. [Command line](/docs/0.46.0/cli): the `gufo` commands and their main options.
5. [Server](/docs/0.46.0/server): the HTTP API, clients, llama-swap and exposure.

## Run it well

- [Cache](/docs/0.46.0/cache): how Gufo reuses work across requests, and how to size it.
- [Speculative decoding](/docs/0.46.0/speculative): let a drafter guess tokens so text
  models answer faster, and check how many guesses they keep.
- [LoRA and steering](/docs/0.46.0/lora): adapt a text or image model at run time and
  pick adapters per request.
- [Run as a service](/docs/0.46.0/service): keep a server running across reboots and
  GPU failures with systemd, in a container or from a package.
- [Several servers](/docs/0.46.0/several-servers): run more than one `gufo serve` on a
  machine, see what each one holds and get a warning when a model doesn't fit.
- [Two machines](/docs/0.46.0/two-machines): serve one model from two machines joined
  by USB4.
- [Troubleshooting](/docs/0.46.0/troubleshooting): diagnostics, logs and common failures.
- [Benchmarks](/docs/0.46.0/benchmarks): how the published speeds are measured.
- [Versions](/docs/0.46.0/versions): what a release promises, where it's published and how to follow releases.

## Extend it

- [Extensions](/docs/0.46.0/extensions): add community models to your Gufo.
- [Writing an extension](/docs/0.46.0/writing-extensions): port a model of your own.
- [Extension API](/docs/0.46.0/extension-api): versions and the contracts a provider
  implements.

## About

- [Reference projects](/docs/0.46.0/reference-projects): the open-source engines Gufo
  builds on.

## Contribute

Developer documentation, design records and per-model evidence live in
[`internal/`](https://github.com/gufo-org/gufo/blob/v0.46.0/docs/internal/development.md), in the repository only. Start with
[development](https://github.com/gufo-org/gufo/blob/v0.46.0/docs/internal/development.md) and [testing](https://github.com/gufo-org/gufo/blob/v0.46.0/docs/internal/testing.md).

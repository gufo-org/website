---
title: "Install"
summary: "Gufo runs on Linux x86-64 with an AMD RDNA 3.5 GPU and 32 GiB to 192 GiB of unified memory. Prepare the host, then pick one install method."
source: "docs/install/README.md"
anchors: {"prepare-the-host":"/docs/development/install/host","kernel-and-devices":"/docs/development/install/host#kernel-and-devices","memory-settings":"/docs/development/install/host#memory-settings","npu":"/docs/development/install/host#npu","container":"/docs/development/install/container","debian-package":"/docs/development/install/debian","extensions":"/docs/development/install/debian#extensions","linux-archive":"/docs/development/install/linux-archive","arch-linux":"/docs/development/install/arch","nix":"/docs/development/install/nix","install":"/docs/development/install/nix#install","scheduled-models-on-nixos":"/docs/development/install/nix#scheduled-models-on-nixos","usb4-link-on-nixos":"/docs/development/install/nix#usb4-link-on-nixos","build-from-source":"/docs/development/install/source","build-fewer-models":"/docs/development/install/source#build-fewer-models","windows":"/docs/development/install/windows","upgrade-and-uninstall":"/docs/development/install/upgrade","upgrade":"/docs/development/install/upgrade#upgrade","uninstall":"/docs/development/install/upgrade#uninstall","models":"/docs/development/models","choose-a-model":"/docs/development/models#choose-a-model","memory":"/docs/development/models#memory","all-models":"/docs/development/models#all-models","model-files":"/docs/development/models#model-files"}
---

Gufo runs on Linux x86-64 with an AMD RDNA 3.5 GPU and 32 GiB to 192 GiB of
unified memory. Prepare the host, then pick one install method.

| Machine | Processors | GPU target | Status |
| --- | --- | --- | --- |
| Strix Halo | Ryzen AI Max 300 | `gfx1151` | Supported; kernels are tuned here |
| Gorgon Halo | Ryzen AI Max 400 | `gfx1151` | Supported |
| Strix Point | Ryzen AI 9 300 | `gfx1150` | Supported |
| Gorgon Point | Ryzen AI 400 | `gfx1150` | Supported |
| Krackan Point | Ryzen AI 5 and 7 300 | `gfx1152` | Work in progress |

[Models](/docs/development/models#choose-a-model) shows which models fit your
machine's memory.

1. [Prepare the host](/docs/development/install/host): kernel and firmware, device groups, GPU memory
   (GTT) and locked memory, NPU power.
2. Install Gufo:
   - [Container](/docs/development/install/container): the `gufo-runtime` image, with everything Gufo
     needs. Works on any distribution and on both GPUs.
   - [Debian package](/docs/development/install/debian): an APT repository for Debian 13 and 14.
   - [Linux archive](/docs/development/install/linux-archive): the release `.tar.gz` with every
     library bundled. Runs on any glibc-based distribution.
   - [Arch Linux](/docs/development/install/arch): the community AUR package, Strix Halo only.
   - [Nix](/docs/development/install/nix): the flake with prebuilt packages, plus NixOS modules for
     scheduled model downloads and the USB4 link.
   - [Build from source](/docs/development/install/source): CMake with Nix or your distribution's
     libraries.
   - [Windows](/docs/development/install/windows): the release ZIP, a development target.
3. [Install a model](/docs/development/models#model-files) after `gufo diagnose`
   reports a working setup.
4. [Upgrade and uninstall](/docs/development/install/upgrade) when a new release comes out, or to
   remove Gufo and its data.

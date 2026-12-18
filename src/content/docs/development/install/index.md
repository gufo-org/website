---
title: "Install"
summary: "Gufo runs on Linux x86-64 with an AMD RDNA 3.5 GPU: gfx1151 (Strix Halo) or gfx1150 (Strix Point). Prepare the host, then pick one install method."
source: "docs/install/README.md"
anchors: {"prepare-the-host":"/docs/development/install/host","kernel-and-devices":"/docs/development/install/host#kernel-and-devices","memory-settings":"/docs/development/install/host#memory-settings","npu":"/docs/development/install/host#npu","container":"/docs/development/install/container","debian-package":"/docs/development/install/debian","arch-linux":"/docs/development/install/arch","nix":"/docs/development/install/nix","install":"/docs/development/install/nix#install","scheduled-models-on-nixos":"/docs/development/install/nix#scheduled-models-on-nixos","usb4-link-on-nixos":"/docs/development/install/nix#usb4-link-on-nixos","build-from-source":"/docs/development/install/source","windows":"/docs/development/install/windows","models":"/docs/development/models","model-files":"/docs/development/models#model-files"}
---

Gufo runs on Linux x86-64 with an AMD RDNA 3.5 GPU: `gfx1151` (Strix Halo) or
`gfx1150` (Strix Point). Prepare the host, then pick one install method.

1. [Prepare the host](/docs/development/install/host): kernel and firmware, device groups, GPU memory
   (GTT) and locked memory, NPU power.
2. Install Gufo:
   - [Container](/docs/development/install/container): the `gufo-runtime` image, with everything Gufo
     needs. Works on any distribution and on both GPUs.
   - [Debian package](/docs/development/install/debian): an APT repository for Debian 13.
   - [Arch Linux](/docs/development/install/arch): the community AUR package, Strix Halo only.
   - [Nix](/docs/development/install/nix): the flake with prebuilt packages, plus NixOS modules for
     scheduled model downloads and the USB4 link.
   - [Build from source](/docs/development/install/source): CMake with Nix or your distribution's
     libraries.
   - [Windows](/docs/development/install/windows): the release ZIP, a development target.
3. [Install a model](/docs/development/models#model-files) after `gufo diagnose`
   reports a working setup.

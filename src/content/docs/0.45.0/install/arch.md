---
title: "Arch Linux"
summary: "Install Gufo on Arch Linux from the community-maintained AUR package, which builds each release from source."
source: "docs/install/arch.md"
---

Install Gufo on Arch Linux from the community-maintained AUR package, which
builds each release from source.

[Prepare the host](/docs/0.45.0/install/host) first. The [`gufo` AUR package](https://aur.archlinux.org/packages/gufo)
is updated after each release is published and builds it with ROCm from Arch's
repositories, for Strix Halo (`gfx1151`) only; on Strix Point, use the
[container](/docs/0.45.0/install/container), the [Linux archive](/docs/0.45.0/install/linux-archive) or
[Nix](/docs/0.45.0/install/nix).

Install it with an AUR helper such as [paru](https://github.com/Morganamilo/paru):

```sh
paru -S gufo
```

`paru -Syu` updates it with the rest of the system. Without a helper, build
the package yourself:

```sh
git clone https://aur.archlinux.org/gufo.git
cd gufo && makepkg -si
```

For NPU features, also install `xrt` and `xrt-plugin-amdxdna`; without them,
Gufo runs on the GPU. Then run `gufo diagnose` to check the setup.

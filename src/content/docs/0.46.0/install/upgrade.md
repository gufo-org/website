---
title: "Upgrade and uninstall"
summary: "Move to a new Gufo release, or remove Gufo and the files it keeps outside its install."
source: "docs/install/upgrade.md"
---

Move to a new Gufo release, or remove Gufo and the files it keeps outside its
install.

## Upgrade

[Versions](/docs/0.46.0/versions) explains what a release may change; read the
release notes before a new major or minor version.

| Install | Upgrade |
| --- | --- |
| [Container](/docs/0.46.0/install/container) | `podman pull ghcr.io/gufo-org/toolboxes/gufo-runtime:latest`, then recreate the container; a [Quadlet service](/docs/0.46.0/service#container-with-quadlet) can update itself |
| [Debian](/docs/0.46.0/install/debian) | `sudo apt update && sudo apt upgrade` |
| [Arch Linux](/docs/0.46.0/install/arch) | `paru -Syu` |
| [Nix](/docs/0.46.0/install/nix) | `nix profile upgrade --all`, or update the flake input that pins Gufo |
| [Linux archive](/docs/0.46.0/install/linux-archive) | Extract the new archive beside the old one, point `PATH` or your launcher script at it, then delete the old directory |
| [Source](/docs/0.46.0/install/source) | Fetch the new revision and build again |
| [Windows](/docs/0.46.0/install/windows) | Extract the new ZIP into a new folder and delete the old one |

Then:

1. Run `gufo diagnose` to check the new build against your host.
2. Run `gufo extension update` if you installed
   [extension modules](/docs/0.46.0/extensions#modules). A module is built for one
   Gufo build, so the new one skips it until it is rebuilt.
3. Restart any running server, such as a [service](/docs/0.46.0/service); the old
   process keeps running the old binary.

If your container keeps models in a folder mounted at `/models` or extensions
in the volume `gufo-extensions`, move the contents of that folder into
`~/.local/share/gufo/models`, install the extensions again, and start the
container with the [data folder](/docs/0.46.0/install/container) mounted.

## Uninstall

| Install | Remove |
| --- | --- |
| Container | `podman rmi ghcr.io/gufo-org/toolboxes/gufo-runtime:latest`, and the Quadlet unit if you added one |
| Debian | `sudo apt remove gufo gufo-extension-sdk gufo-archive-keyring` |
| Arch Linux | `paru -R gufo` |
| Nix | `nix profile list` to find its name, then `nix profile remove <name>` |
| Linux archive, Windows | Delete the extracted directory |
| Source | Delete the build directory, or what `cmake --install` installed |

Gufo's data stays behind, because another install can reuse it. Delete what
you no longer want:

| Path | Holds |
| --- | --- |
| `~/.local/share/gufo/models`, or `$GUFO_MODELS_DIR` | Model files; usually the largest. [`gufo model clean`](/docs/0.46.0/cli/models#cleaning-model-files) removes only what no model needs |
| `~/.local/share/gufo/extensions`, or `$GUFO_EXTENSIONS_DIR` | Installed extension modules and their source |
| `~/.cache/gufo` | Caches, such as model file digests |
| The `--cache-disk` directories | Saved conversations of the [disk cache](/docs/0.46.0/cache#disk) |

On Windows the first three live under `%LOCALAPPDATA%\gufo`.

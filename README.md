# Gufo Website

Official documentation and benchmarks website for the [gufo](https://github.com/gufo-org) inference engine, built with [Astro](https://astro.build).

## Development

Use the Nix Flake development shell for all workflows:

```sh
# Start local dev server on port 7474
nix develop -c pnpm dev --port 7474 --host

# Build static production site to dist/
nix develop -c pnpm build

# Preview the production build locally
nix develop -c pnpm preview --port 7474 --host
```

Alternatively, enter the dev shell interactively:

```sh
nix develop
pnpm dev
```

## Documentation

`/docs` is Gufo's public documentation (`docs/*.md`, each section, a
`docs/<dir>/` with a `README.md` such as `docs/models/` and `docs/install/`, and
`docs/figures/` in [gufo-org/gufo](https://github.com/gufo-org/gufo)), kept
here as one copy per release, plus `development` for Gufo `main`, under
`src/content/docs/<version>/`.
`src/content/docs/versions.json` lists them, releases newest first, with the
navigation taken from Gufo's `docs/README.md`: a section's index is
`/docs/<version>/<dir>`, the pages its `README.md` lists appear under its entry,
and the models table becomes its own group. `/docs/<page>` redirects to the
newest release.

Don't edit those files by hand: change the docs in Gufo. The
**Sync Gufo docs** workflow (`.github/workflows/sync-docs.yml`) copies them with
`scripts/sync-docs.mjs`, checks and builds the site, and merges the result
through a pull request, whose push deploys the site:

- `gufo-release`, sent by Gufo's release workflow with the new tag, adds that
  release. The 10 newest releases are kept, and `/docs` shows the newest.
- `gufo-docs`, sent by Gufo's `docs-website.yml` when a push to `main` changes
  the public docs, refreshes the `development` version.
- A manual run syncs any Gufo ref.

It uses the `gufo-release-bot` app token (org variable `RELEASE_APP_CLIENT_ID`,
secret `RELEASE_APP_PRIVATE_KEY`), so Actions in this repository don't need
permission to create pull requests. Locally:

```sh
node scripts/sync-docs.mjs --source ../gufo --version development --ref main
```

## Benchmarks

`/benchmarks` draws every model's `docs/internal/models/<model>/benchmarks.json`
in [gufo-org/gufo](https://github.com/gufo-org/gufo), validated against Gufo's
`schemas/benchmarks.schema.json` and the metric registry
`schemas/benchmark-metrics.json`. `src/data/benchmarks.json` holds them with
the registry; `src/data/benchmarks.ts` turns any category's suites into tables,
charts and highlights and holds no numbers. The highlight cards and the order of
the suites come from the category profile in the registry (`highlights`,
`suites`), as Gufo's `gufo.benchmarks.highlights` derives them, so models of one
category show the same cards and canonical suites in the same order; canonical
cells without a result read "Not measured yet", and retired suites follow the
others with their reason.

Don't edit `benchmarks.json` by hand. The **Sync Gufo benchmarks** workflow
(`.github/workflows/sync-benchmarks.yml`) rewrites it with
`scripts/sync-benchmarks.mjs` when Gufo sends `gufo-benchmarks` after a push to
`main` changes those files, or on a manual run, then checks, builds and merges
it like the docs. The validator in `scripts/lib/benchmarks.mjs` accepts the
current schema major (`gufo-benchmarks/2`) and the previous one through a port
of Gufo's `core.upgrade`, ignores
unknown fields, drops `evidence` (Gufo keeps it in per-run
`artifacts/evidence/` files the sync does not fetch) and fails on any invalid
file. Results are grouped by their host's `platform` (Strix Halo, Gorgon Halo,
Strix Point): the model's default platform first, every other one in its own
tables, charts and gains, never mixed. Locally:

```sh
node scripts/sync-benchmarks.mjs --ref main          # fetch gufo-org/gufo
node scripts/sync-benchmarks.mjs --gufo-dir ../gufo  # a local checkout
pnpm test                                            # validator and fixtures
node scripts/check-core-parity.mjs --gufo-dir ../gufo [--write]  # against core.py
```

The validator and the highlight derivation must agree with Gufo's
`tools/gufo/benchmarks/core.py`. `test/fixtures/core-parity.json` lists
mutations of the fixtures; `scripts/check-core-parity.mjs` runs each through both
and, with `--write`, records core.py's verdicts, upgrades and highlights in
`core-parity.expected.json`, which `pnpm test` checks without Python. Rerun it
after copying a new Gufo revision into the fixtures or changing the validator.

`test/fixtures/gufo` is a Gufo-shaped tree with every model's results at the
revision in `test/fixtures/gufo/REVISION`; `test/fixtures/gufo-v1` holds the
same models before the move to `gufo-benchmarks/2`;
`test/fixtures/gufo-example` adds an invented speech model that exercises every
result status.

## Extensions

`/extensions` lists two tiers. Core extensions are written by hand in
`src/data/extensions.ts`. Community extensions are the reviewed entries of the
[extension registry](https://github.com/gufo-org/gufo-extension):
`src/data/registry.json` holds every entry of its `index.json`, with the
providers and options of each newest release read from its `extension.json` at
the reviewed commit, plus the extension API version of Gufo's newest releases
and `main`, which drives the "Works with Gufo" filter.

Don't edit `registry.json` by hand. The **Sync reviewed extensions** workflow
(`.github/workflows/sync-extensions.yml`) rewrites it with
`scripts/sync-extensions.mjs` when the registry's `website.yml` sends
`gufo-extensions` after a push to its `main`, when Gufo sends `gufo-release`, or
on a manual run, then checks, builds and merges it like the docs. Only display
titles live in `extensions.ts`; a new entry shows its registry name until one
is added. A newest release that names a `benchmarks` file has it validated like
Gufo's own and shown in the extension's details as reported by its maintainer.
Locally:

```sh
git clone --filter=blob:none --no-checkout https://github.com/gufo-org/gufo /tmp/gufo-tags
node scripts/sync-extensions.mjs --registry ../gufo-extension \
  --ref "$(git -C ../gufo-extension rev-parse HEAD)" --gufo /tmp/gufo-tags
```

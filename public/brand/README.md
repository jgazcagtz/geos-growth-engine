# Apollo logo slot

Drop the official Apollo.io logo here as `apollo-logo.svg` (a
dark-background variant, ~24px tall, under 8KB) and every Apollo mark in the
experience upgrades from the clean text label to the official asset
automatically — no code change.

- `src/config/apollo.ts` is the single place the asset path is declared.
- The runtime probes for the file once per session and falls back to the
  text label when it is absent.
- Usage is referential (indicating which platform powers each layer) —
  it must follow Apollo's brand guidelines and never imply endorsement.
  This project keeps its own palette deliberately.

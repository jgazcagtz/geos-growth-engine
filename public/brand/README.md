# Apollo logo assets

The official Apollo.io mark, recolored per theme (both variants ship in this
directory):

| File | Fill | Used on |
| --- | --- | --- |
| `apollo-logo.svg` | white | dark theme (default) |
| `apollo-logo-dark.svg` | `#1F1F1E` | light theme |

`src/config/apollo.ts` is the single place the asset paths are declared, and
`src/components/brand/ApolloBadge.tsx` picks the variant from the active
theme automatically. Every Apollo mark in the experience — intro cover,
legend strip, film top bar, node badges, the About card and the mobile flow —
renders through that component.

To swap in a different asset (e.g. the full wordmark), replace these two
files: square mark, ~24px render height, under 8KB each. If a variant is
missing, the badge falls back to the clean text label automatically.

Usage is referential — it indicates which platform powers each layer of the
architecture and must follow Apollo's brand guidelines; it never implies
endorsement, and this project keeps its own palette deliberately.

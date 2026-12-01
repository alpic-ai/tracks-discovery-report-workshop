# Tracks Discovery Report Starter

A local HTML report for the Le Galion workshop, using the Alpic prospect report layout. The sample contains fictional products, agents, and answers. Download or clone the folder and replace the sample with your own Tracks discovery results.

Start the preview from this folder:

```sh
python3 -m http.server 8000 -b 127.0.0.1
```

Open [localhost:8000](http://localhost:8000/). The report reads `report-data.json` and uses bundled fonts. Keep the report and run data local.

## Report data

Use `report-data.json` as a working example of the format. Set `example` to `false`, set the title and product, and replace the summary, runs, and evidence with the actual results. Copy the section and block shapes you need, and omit sections with insufficient evidence.

- `prospect` has a short `key` and a display `name`. Use a consistent key per product in every run. List alternative product keys and display names in `products`.
- `agents` and `usecases` list stable IDs and display names. Include the exact buyer `prompt` for each use case. Use a distinct agent ID for each model you want to compare separately.
- `runs` contains one entry per eligible completed answer. Set `uc`, `agent`, `rep`, `primary`, `top3`, and `cited`. Use `primary: null` for a completed answer with no clear choice. Set `cited` when the product was mentioned anywhere in the final answer. Set `siteOpened` to a boolean only when you can establish whether the official website was opened.
- For `surfaced`, use `memory` when the agent named the product before any source showed it, `found` when a trace shows it discovering the product, `never` when visible sources show it did not encounter the product, `nosearch` when recorded activity shows no web activity, or `unknown` when the trace is insufficient. The discovery flow uses only answers with known paths.
- `summary` is a short list of findings. Each row has a `value`, `caption`, `title`, `text`, and an optional `href` to a section or block, such as `#results`.
- `sections` holds the report sections with their `id`, `title`, and `blocks`. The `prompts`, `kpis`, `results`, `usecaseBars`, `funnel`, and `strip` blocks render from the run data. The `reasons`, `pages`, `keywords`, `misinfo`, and `actions` blocks take findings extracted from the run evidence. `text` blocks accept plain `text` or a list of `bullets`.
- Include sample size, exclusions, dates, units, and coverage limits in the methodology. Add a link to the execution where readers can inspect the evidence. Use `stats: false` on the discovery flow when its additional comparisons would lack enough evidence.

Optional logos must be local files inside `assets`. Font license files are in `assets/fonts`.

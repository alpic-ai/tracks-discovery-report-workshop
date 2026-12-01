# Tracks Discovery Report Starter

A static HTML starter for the Le Galion workshop. Copy it locally, then replace the illustrative data with results from your own Tracks discovery execution.

From the folder, start a local preview:

```sh
python3 -m http.server 8000 -b 127.0.0.1
```

Open [localhost:8000](http://localhost:8000/). The report has no build step or external runtime dependencies.

## Report data

Edit `report-data.json`. Set `example` to `false` for real results. Add your product, a short summary, and the Tracks execution URL. Keep the report and its run data local.

Each rate uses a `count` and an eligible `total`. Use the same metric keys under `metrics`, `byTask`, and `byAgent`: `first`, `topThree`, `mentioned`, and `siteOpened`. Use `{"count": 0, "total": 0}` for a metric you want to show as unavailable. Task rows can include the original `prompt`.

Add rows to `competitors` when you can identify a primary pick reliably. In `evidence` and `actions`, each entry has a `title`, `text`, and optional `links` with `label` and `url`. Actions can include a `nextStep`. Use `methodology` for the date, setup, denominators, exclusions, and coverage limits. Empty sections are omitted.

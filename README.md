# Mobile App Review Summarization with Chain of Density Prompting

Supplementary data (`data/Supplement Data.zip`) and its interactive dashboard (`dashboard/`).

## Where the dashboard runs

| | Address |
|---|---|
| **Local** | **http://localhost:8601/** (fixed port, always reused) |
| GitHub Pages | https://shristishrestha.github.io/Summarize-Mobile-App-Reviews/ (deployed from the `dashboard` branch, see [dashboard/DEPLOY.md](dashboard/DEPLOY.md)) |

## Run it locally

From the workspace root (`1__publication-dashboards/`), which has the shared venv:

```bash
./dashboards.sh setup                  # once: create .venv and install requirements
./dashboards.sh serve asej-codr-rev-summ
```

`serve` builds the data from the zip the first time, then serves it at http://localhost:8601/. To rebuild after the zip changes:

```bash
./dashboards.sh build asej-codr-rev-summ
```

In the Claude desktop app, the preview server for this dashboard is named `asej-codr-rev-summ` in `.claude/launch.json`.

## More

- [dashboard/README.md](dashboard/README.md): sections, how it works, data notes
- [dashboard/DEPLOY.md](dashboard/DEPLOY.md): GitHub Pages checklist

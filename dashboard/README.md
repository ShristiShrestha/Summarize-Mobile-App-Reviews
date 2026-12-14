# Mobile App Review Summarization with Chain of Density Prompting — dashboard

An interactive, accessible dashboard for this project's supplementary data (`data/Supplement Data.zip`).

App Store reviews of 8 apps; GPT-4 summaries from the Vanilla, CoD and CoDr prompts; a hybrid TF·IDF baseline; CoDr summaries from Gemini 1.5 Flash and Llama 3.1 70B; entity density, GPT-based readability scores and a 48-form user study.

**Local URL:** http://localhost:8601/ (fixed port, always reused)
**Published URL:** https://shristishrestha.github.io/Summarize-Mobile-App-Reviews/ (see [DEPLOY.md](DEPLOY.md))

## Sections

| Section | What it shows |
|---|---|
| Overview | headline numbers, density and user-study charts, and the supplement's README |
| Reviews | raw review counts and star-rating distribution per app, plus a searchable table of the reviews sampled for summarization |
| Entity density | entities, length and density by iteration: CoD vs CoDr, against baselines and across GPT-4, Gemini and Llama |
| Readability | GPT-4 fluency and coherence scores and the user study, by iteration and by app |
| Summary explorer | read any summary with its labelled entities and GPT-eval analysis |
| Entity recall | entities hand-labelled in review subsamples, their classes and the labelled reviews |
| Prompts & files | the three prompts, the readability prompt, ANOVA / Games-Howell screenshots and downloads |

Every chart has a **Table** button (an accessible data table), a hover/focus tooltip and keyboard-focusable marks. The page follows the OS light/dark setting and has a manual toggle. Tables can be sorted, searched and filtered. Pages that hold both charts and a long list split them into sub-tabs, so the list is one click away instead of a long scroll.

## How it works

```
asej-codr-rev-summ/
├── data/Supplement Data.zip      ← source of truth (unchanged)
├── .github/workflows/deploy-pages.yml
└── dashboard/
    ├── build_data.py             ← reads the zip → site/data/*.json + site/files/*
    ├── requirements.txt          ← same as the shared ../../requirements.txt
    └── site/                     ← static site published to GitHub Pages
        ├── index.html, app.js    ← this dashboard
        ├── assets/kit.css, kit.js← shared kit (copied from 0__dashboard-kit)
        ├── data/                 ← generated, git-ignored
        └── files/                ← generated, git-ignored (PDFs, images, zip)
```

No framework and no build step for the front end: plain HTML, CSS and JavaScript with hand-rolled SVG charts. `build_data.py` reads the zip in place (it never extracts it) with `openpyxl` and `python-docx`.

### Generated data

| File | Contents |
|---|---|
| `reviews.json` | per-app review counts, star distribution, dates (from `raw reviews/*.csv`) |
| `sampled_reviews.json` | all reviews used for summarization |
| `summaries.json` | GPT-4 CoD/CoDr, Vanilla, TF·IDF, Gemini and Llama summaries with entities and density |
| `readability.json` | mean GPT-eval rating per summary + evaluator analysis; user-study responses |
| `recall.json` | labelled entity counts, entity classes, labelled reviews |
| `methods.json` | prompts and the original README |
| `meta.json` | app list |

## Run locally

All dashboards share one virtual environment at the workspace root (`1__publication-dashboards/.venv`). From the workspace root:

```bash
./dashboards.sh setup                 # once: create .venv and install requirements
./dashboards.sh build asej-codr-rev-summ
./dashboards.sh serve asej-codr-rev-summ          # → http://localhost:8601/
```

Without the helper script (also from the workspace root):

```bash
.venv/bin/python asej-codr-rev-summ/dashboard/build_data.py
.venv/bin/python 0__dashboard-kit/serve.py 8601 asej-codr-rev-summ/dashboard/site
```

Re-run the build whenever `data/Supplement Data.zip` changes. The page has to be served over HTTP (it fetches JSON), so opening `index.html` as a file will not work.

## Data notes

- GPT-eval scores are the mean of the `Rating:` values parsed from each evaluator response.
- Two `labelled entitities classes/*.json` files have trailing commas; the build parses them leniently.
- Lyft raw reviews use a different date format (`m/d/Y H:M`); dates are normalised to ISO.
- The raw review CSVs (~22 MB) are summarised, not shipped as JSON; the full zip is downloadable from the page.

## Editing

- Page content and charts: `site/app.js` (one render function per section).
- Title, subtitle, header links: `site/index.html`.
- Shared styles and chart code live in `0__dashboard-kit/` at the workspace root. Edit them there and run `0__dashboard-kit/sync-kit.sh` to copy them into every dashboard; don't edit `site/assets/` directly.

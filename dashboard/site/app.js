/* asej-codr-rev-summ dashboard */
(function () {
  const { h, fmt, card, tiles, barChart, stackedBar, lineChart, table, chips, select, segmented, subtabs, markdown, docList, mean, clear, icon } = Kit;

  const STAR_COLORS = ["var(--d-neg2)", "var(--d-neg1)", "var(--d-mid)", "var(--d-pos1)", "var(--d-pos2)"];
  const STAR_INK = ["var(--on-strong)", "var(--on-soft)", "var(--on-soft)", "var(--on-soft)", "var(--on-strong)"];
  const READ_LEVELS = ["UNREADABLE", "SOMEWHAT READABLE", "READABLE", "EASY TO READ"];
  const READ_COLORS = ["var(--d-neg2)", "var(--d-neg1)", "var(--d-pos1)", "var(--d-pos2)"];
  const READ_INK = ["var(--on-strong)", "var(--on-soft)", "var(--on-soft)", "var(--on-strong)"];
  const ITS = [1, 2, 3, 4, 5];
  const METHOD_LABEL = { cod: "GPT-4 · CoD", codr: "GPT-4 · CoDr", vanilla: "GPT-4 · Vanilla", tfidf: "Hybrid TF·IDF", gemini: "Gemini 1.5 Flash · CoDr", llama: "Llama 3.1 70B · CoDr" };
  const title = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  const d3 = (v) => fmt(v, 3);
  const titled = (ic, text, ...rest) => h("section", { class: "card" }, h("h3", { class: "card-title" }, icon(ic), text), ...rest);

  function appName(meta, id) { const a = meta.apps.find((x) => x.id === id); return a ? a.name : id; }

  /* README links point into the original repo; map the ones we ship, keep the rest as plain text. */
  const SHIPPED = { "itr-1.png": 1, "itr-2.png": 1, "itr-3.png": 1, "itr-4.png": 1, "itr-5.png": 1, "survey-responses-session-1.pdf": 1, "survey-responses-session-2.pdf": 1 };
  const shipped = (u) => {
    if (/^https?:/.test(u)) return u;
    const base = decodeURIComponent(u.split("/").pop()).replace(/\.zip$/, ".pdf");
    return SHIPPED[base] ? "files/" + base : null;
  };

  /* ---------------- Overview ---------------- */
  function overview(el, { meta, reviews, summaries, readability, methods }) {
    const raw = reviews.apps.reduce((a, b) => a + b.raw, 0);
    const sampled = reviews.apps.reduce((a, b) => a + b.sampled, 0);
    const nSumm = ["cod", "codr"].reduce((a, m) => a + Object.values(summaries.gpt[m]).flat().length, 0) +
      Object.keys(summaries.baselines.vanilla).length + Object.keys(summaries.baselines.tfidf).length +
      ["gemini", "llama"].reduce((a, m) => a + Object.values(summaries.other[m]).flat().length, 0);
    tiles(el, [
      { icon: "apps", label: "Apps", value: meta.apps.length, note: "in 4 domains" },
      { icon: "doc", label: "Raw App Store reviews", value: raw, note: "2021–2023" },
      { icon: "sample", label: "Reviews sampled for summarization", value: sampled },
      { icon: "summary", label: "Summaries analyzed", value: nSumm, note: "from 6 methods" },
      { icon: "users", label: "User-study ratings", value: readability.survey.length * 3, note: `from ${readability.survey.length} forms` },
    ]);
    const grid = h("div", { class: "grid side" });
    el.appendChild(grid);
    const charts = h("div", { class: "stack" });
    grid.append(charts, titled("info", "README", markdown(methods.readme.replace(/^#\s[^\n]*\n+/, ""), { link: shipped, img: shipped })));
    const c1 = card(null); charts.appendChild(c1);
    const dens = (m) => ITS.map((i) => mean(Object.values(summaries.gpt[m]).map((rows) => (rows.find((r) => r.iteration === i) || {}).density)));
    const base = (m) => mean(Object.values(summaries.baselines[m]).map((r) => r.density));
    lineChart(c1, {
      title: "Entity density rises with each CoD / CoDr iteration",
      subtitle: "Mean entities per token across 8 apps (GPT-4). Dashed lines: single-shot baselines.",
      x: ITS.map(String), xTitle: "Iteration", series: [{ name: "CoDr", values: dens("codr") }, { name: "CoD", values: dens("cod") }],
      refLines: [{ label: "Vanilla", value: base("vanilla") }, { label: "TF·IDF", value: base("tfidf") }], format: d3,
    });
    const c2 = card(null); charts.appendChild(c2);
    stackedBar(c2, {
      title: "User-study readability of CoDr summaries",
      subtitle: "Ratings of GPT-4 CoDr summaries at iterations 3, 4 and 5.",
      categories: ["Iteration 3", "Iteration 4", "Iteration 5"],
      series: READ_LEVELS.map((lv, i) => ({ name: title(lv), color: READ_COLORS[i], ink: READ_INK[i], values: ["it3", "it4", "it5"].map((k) => readability.survey.filter((r) => r[k] === lv).length) })),
    });
  }

  /* ---------------- Reviews ---------------- */
  function reviewsSection(el, { reviews, sampled_reviews }) {
    const apps = reviews.apps;
    subtabs(el, [
      { id: "summary", label: "Collection summary", icon: "bars", render(p) {
        const grid = h("div", { class: "grid cols-2" });
        p.appendChild(grid);
        const c1 = card(null); grid.appendChild(c1);
        barChart(c1, { title: "Raw reviews collected per app", subtitle: "Apple App Store, scraped with app_store_scraper.", categories: apps.map((a) => `${a.name} (${a.domain})`), series: [{ name: "Reviews", values: apps.map((a) => a.raw) }], categoryLabel: "App" });
        const c2 = card(null); grid.appendChild(c2);
        stackedBar(c2, {
          title: "Star-rating distribution of raw reviews", subtitle: "Share of each app's reviews by star rating.",
          categories: apps.map((a) => a.name),
          series: [1, 2, 3, 4, 5].map((st, i) => ({ name: `${st}★`, color: STAR_COLORS[i], ink: STAR_INK[i], values: apps.map((a) => a.ratings[i]) })),
        });
        const c3 = card(null); p.appendChild(c3);
        table(c3, {
          caption: "Review collection per app",
          columns: [
            { key: "name", label: "App" }, { key: "domain", label: "Domain" }, { key: "raw", label: "Raw reviews", num: true },
            { key: "meanRating", label: "Mean ★", num: true, format: (v) => fmt(v, 2) }, { key: "first", label: "First review" }, { key: "last", label: "Last review" },
            { key: "devResponses", label: "Developer replies", num: true }, { key: "sampled", label: "Sampled", num: true },
          ],
          rows: apps, search: false, pageSize: 20,
        });
      } },
      { id: "sampled", label: "Sampled reviews", icon: "chat", count: sampled_reviews.length, render(p) {
        const c4 = card(null); p.appendChild(c4);
        table(c4, {
          caption: "Reviews sampled for summarization",
          columns: [{ key: "app", label: "App" }, { key: "date", label: "Date" }, { key: "rating", label: "★", num: true }, { key: "review", label: "Review", wrap: true }],
          rows: sampled_reviews, pageSize: 15,
          filters: [{ key: "app", label: "App", options: apps.map((a) => a.name) }, { key: "rating", label: "Rating", options: ["1", "2", "3", "4", "5"] }],
          searchPlaceholder: "Search review text…",
        });
      } },
    ], { key: "reviews" });
  }

  /* ---------------- Entity density ---------------- */
  function densitySection(el, { meta, summaries }) {
    const state = { metric: "density", app: "all" };
    const METRICS = [["density", "Entity density"], ["entities", "Entities"], ["tokens", "Length (tokens)"]];
    const fmtFor = (m) => (m === "density" ? d3 : (v) => fmt(v, 1));
    el.appendChild(h("div", { class: "controls" },
      segmented("Measure", METRICS, state.metric, (v) => { state.metric = v; draw(); }),
      select("App", [["all", "Mean of all 8 apps"]].concat(meta.apps.map((a) => [a.id, a.name])), state.app, (v) => { state.app = v; draw(); })));
    const host = h("div");
    el.appendChild(host);
    function draw() {
      clear(host);
      const m = state.metric, f = fmtFor(m);
      const appIds = state.app === "all" ? meta.apps.map((a) => a.id) : [state.app];
      const scope = state.app === "all" ? "Mean across 8 apps" : appName(meta, state.app);
      subtabs(host, [
        { id: "charts", label: "Charts", icon: "line", render(p) {
          const gptSeries = (meth) => ITS.map((i) => mean(appIds.map((a) => ((summaries.gpt[meth][a] || []).find((r) => r.iteration === i) || {})[m])));
          const base = (meth) => mean(appIds.map((a) => (summaries.baselines[meth][a] || {})[m]));
          const grid = h("div", { class: "grid cols-2" });
          p.appendChild(grid);
          const c1 = card(null); grid.appendChild(c1);
          lineChart(c1, {
            title: `GPT-4: CoD vs CoDr, ${METRICS.find((x) => x[0] === m)[1].toLowerCase()}`, subtitle: `${scope}. Dashed lines: Vanilla prompt and TF·IDF baseline.`,
            x: ITS.map(String), xTitle: "Iteration", series: [{ name: "CoDr", values: gptSeries("codr") }, { name: "CoD", values: gptSeries("cod") }],
            refLines: [{ label: "Vanilla", value: base("vanilla") }, { label: "TF·IDF", value: base("tfidf") }], format: f,
          });
          const c2 = card(null); grid.appendChild(c2);
          const other = (model) => ITS.map((i) => mean(summaries.density.filter((r) => r.model === model && r.iteration === i && appIds.includes(r.app)).map((r) => r[m])));
          lineChart(c2, {
            title: "CoDr prompt on three LLMs", subtitle: `${scope}. Same prompt and settings for GPT-4, Gemini 1.5 Flash and Llama 3.1 70B.`,
            x: ITS.map(String), xTitle: "Iteration", series: [{ name: "GPT-4", values: other("gpt") }, { name: "Gemini", values: other("gemini") }, { name: "Llama", values: other("llama") }], format: f,
          });
          p.appendChild(h("p", { class: "muted small" }, "Model differences at each iteration were tested with Welch's one-way ANOVA and Games-Howell post-hoc tests; see ", h("a", { href: "#methods" }, "Prompts & files → Statistical tests"), "."));
        } },
        { id: "table", label: "Per-summary values (GPT-4)", icon: "table", render(p) {
          const rows = [];
          for (const meth of ["cod", "codr"]) for (const a of appIds) for (const r of summaries.gpt[meth][a] || []) rows.push({ app: appName(meta, a), method: METHOD_LABEL[meth], iteration: r.iteration, entities: r.entities, tokens: r.tokens, density: r.density });
          for (const meth of ["vanilla", "tfidf"]) for (const a of appIds) { const r = summaries.baselines[meth][a]; if (r) rows.push({ app: appName(meta, a), method: METHOD_LABEL[meth], iteration: "–", entities: r.entities, tokens: r.tokens, density: r.density }); }
          const c3 = card(null); p.appendChild(c3);
          table(c3, {
            caption: "Entity density per summary",
            columns: [{ key: "app", label: "App" }, { key: "method", label: "Method" }, { key: "iteration", label: "Iteration", num: true }, { key: "entities", label: "Entities", num: true }, { key: "tokens", label: "Tokens", num: true }, { key: "density", label: "Density", num: true, format: d3 }],
            rows, pageSize: 20, filters: [{ key: "method", label: "Method", options: ["GPT-4 · CoD", "GPT-4 · CoDr", "GPT-4 · Vanilla", "Hybrid TF·IDF"] }],
          });
        } },
      ], { key: "density" });
    }
    draw();
  }

  /* ---------------- Readability ---------------- */
  function readabilitySection(el, { meta, readability }) {
    const S = readability.scores, survey = readability.survey, apps = meta.apps;
    subtabs(el, [
      { id: "geval", label: "GPT-4 evaluation", icon: "chart", render(p) {
        const state = { metric: "fluency" };
        p.appendChild(h("div", { class: "controls" }, segmented("GPT-eval criterion", [["fluency", "Fluency"], ["coherence", "Structure & coherence"]], state.metric, (v) => { state.metric = v; draw(); })));
        const host = h("div", { class: "stack" });
        p.appendChild(host);
        function draw() {
          clear(host);
          const m = state.metric;
          const byIt = (meth) => ITS.map((i) => mean(S.filter((r) => r.method === meth && r.iteration === i && r.metric === m).map((r) => r.score)));
          const base = (meth) => mean(S.filter((r) => r.method === meth && r.metric === m).map((r) => r.score));
          const grid = h("div", { class: "grid cols-3" });
          host.appendChild(grid);
          const c1 = card(null); grid.appendChild(c1);
          lineChart(c1, {
            title: `GPT-4 judged ${m === "fluency" ? "fluency" : "structure & coherence"} (1–5)`, subtitle: "Mean over 8 apps; ‘analyze-then-rate’ prompt. Dashed lines: baselines.",
            x: ITS.map(String), xTitle: "Iteration", yMin: 1, yMax: 5, series: [{ name: "CoDr", values: byIt("codr") }, { name: "CoD", values: byIt("cod") }],
            refLines: [{ label: "Vanilla", value: base("vanilla") }, { label: "TF·IDF", value: base("tfidf") }], format: (v) => fmt(v, 2),
          });
          const c2 = card(null); grid.appendChild(c2);
          barChart(c2, {
            title: "Per app: CoDr iteration 5 vs Vanilla", subtitle: `GPT-eval ${m === "fluency" ? "fluency" : "structure & coherence"} score (1–5).`, max: 5,
            categories: apps.map((a) => a.name),
            series: [
              { name: "CoDr it. 5", values: apps.map((a) => (S.find((r) => r.method === "codr" && r.app === a.id && r.iteration === 5 && r.metric === m) || {}).score) },
              { name: "Vanilla", values: apps.map((a) => (S.find((r) => r.method === "vanilla" && r.app === a.id && r.metric === m) || {}).score) },
            ], format: (v) => fmt(v, 2),
          });
          const def = readability.factors[m === "fluency" ? "fluency" : "Structure and Coherence"];
          if (def) grid.appendChild(titled("info", "Criterion definition", h("p", { text: def.definition }), h("ol", { class: "small muted" }, (def.eval_steps || []).map((s) => h("li", { text: s })))));
        }
        draw();
      } },
      { id: "study", label: "User study", icon: "users", render(p) {
        p.appendChild(h("p", { class: "muted", text: "48 senior Computer Science students rated the GPT-4 CoDr summaries from iterations 3, 4 and 5 of one app each (6 forms per app)." }));
        const g2 = h("div", { class: "grid cols-2" });
        p.appendChild(g2);
        const a = card(null), b = card(null);
        g2.append(a, b);
        stackedBar(a, {
          title: "Ratings by iteration", categories: ["Iteration 3", "Iteration 4", "Iteration 5"],
          series: READ_LEVELS.map((lv, i) => ({ name: title(lv), color: READ_COLORS[i], ink: READ_INK[i], values: ["it3", "it4", "it5"].map((k) => survey.filter((r) => r[k] === lv).length) })),
        });
        stackedBar(b, {
          title: "Ratings by app (all three iterations)", categories: apps.map((x) => x.name),
          series: READ_LEVELS.map((lv, i) => ({ name: title(lv), color: READ_COLORS[i], ink: READ_INK[i], values: apps.map((x) => survey.filter((r) => r.app === x.id).reduce((n, r) => n + ["it3", "it4", "it5"].filter((k) => r[k] === lv).length, 0)) })),
        });
      } },
      { id: "responses", label: "Individual responses", icon: "list", count: survey.length, render(p) {
        const c4 = card(null); p.appendChild(c4);
        table(c4, {
          caption: "Survey responses",
          columns: [{ key: "app", label: "App", format: (v) => appName(meta, v) }, { key: "participant", label: "Form ID" }, { key: "it3", label: "Iteration 3", format: title }, { key: "it4", label: "Iteration 4", format: title }, { key: "it5", label: "Iteration 5", format: title }],
          rows: survey, pageSize: 16, filters: [{ key: "app", label: "App", options: apps.map((x) => x.id) }],
        });
      } },
    ], { key: "readability" });
  }

  /* ---------------- Summary explorer ---------------- */
  function explorer(el, { meta, summaries, readability }) {
    const state = { app: meta.apps[0].id, method: "codr", iteration: 5 };
    const methods = ["codr", "cod", "gemini", "llama", "vanilla", "tfidf"];
    const controls = h("div", { class: "controls" });
    el.appendChild(controls);
    const host = h("div");
    el.appendChild(host);
    function renderControls() {
      clear(controls);
      controls.append(
        select("App", meta.apps.map((a) => [a.id, `${a.name} (${a.domain})`]), state.app, (v) => { state.app = v; draw(); }),
        select("Method / model", methods.map((m) => [m, METHOD_LABEL[m]]), state.method, (v) => { state.method = v; renderControls(); draw(); }));
      if (!["vanilla", "tfidf"].includes(state.method)) controls.append(segmented("Iteration", ITS.map((i) => [i, String(i)]), state.iteration, (v) => { state.iteration = +v; draw(); }));
    }
    function draw() {
      clear(host);
      const { app, method } = state;
      let rec;
      if (summaries.gpt[method]) rec = (summaries.gpt[method][app] || []).find((r) => r.iteration === state.iteration);
      else if (summaries.other[method]) {
        rec = Object.assign({}, (summaries.other[method][app] || []).find((r) => r.iteration === state.iteration));
        const d = summaries.density.find((r) => r.model === method && r.app === app && r.iteration === state.iteration);
        if (d) Object.assign(rec, { entities: d.entities, tokens: d.tokens, density: d.density });
      } else rec = summaries.baselines[method][app];
      if (!rec) { host.appendChild(card(null, h("p", { class: "empty", text: "No summary for this combination." }))); return; }
      const it = ["vanilla", "tfidf"].includes(method) ? null : state.iteration;
      const sc = (metric) => (readability.scores.find((r) => r.method === method && r.app === app && r.metric === metric && (it === null ? r.iteration === null : r.iteration === it)) || null);
      const flu = sc("fluency"), coh = sc("coherence");
      const tabs = [{ id: "summary", label: "Selected summary", icon: "summary", render(p) {
        tiles(p, [
          { icon: "tag", label: "Entities", value: rec.entities ?? "–" }, { icon: "doc", label: "Length (tokens)", value: rec.tokens ?? "–" },
          { icon: "layers", label: "Entity density", value: rec.density != null ? fmt(rec.density, 3) : "–" },
          { icon: "eye", label: "GPT-eval fluency", value: flu ? fmt(flu.score, 2) : "–", note: flu ? "of 5" : "not evaluated" },
          { icon: "list", label: "GPT-eval coherence", value: coh ? fmt(coh.score, 2) : "–", note: coh ? "of 5" : "not evaluated" },
        ]);
        const grid = h("div", { class: "grid split" });
        p.appendChild(grid);
        const left = h("div", { class: "stack" });
        grid.appendChild(left);
        left.appendChild(titled("summary", `${appName(meta, app)} · ${METHOD_LABEL[method]}${it ? " · iteration " + it : ""}`, h("p", { style: { fontSize: "1.02rem" }, text: rec.summary })));
        if (flu || coh) left.appendChild(titled("search", "GPT-4 evaluator's analysis",
          flu ? h("p", null, h("strong", null, "Fluency. "), flu.analysis) : null, coh ? h("p", null, h("strong", null, "Structure & coherence. "), coh.analysis) : null));
        const ents = titled("tag", "Entities");
        if (rec.missing && rec.missing.length) ents.append(h("h4", { class: "small muted", text: it ? `Missing entities added in iteration ${it}` : "Entities" }), chips(rec.missing));
        if (rec.pos && rec.pos.length) ents.append(h("h4", { class: "small muted", style: { marginTop: "12px" }, text: "Positive entities (labelled)" }), chips(rec.pos, "pos"));
        if (rec.neg && rec.neg.length) ents.append(h("h4", { class: "small muted", style: { marginTop: "12px" }, text: "Negative entities (labelled)" }), chips(rec.neg, "neg"));
        if (rec.neu && rec.neu.length) ents.append(h("h4", { class: "small muted", style: { marginTop: "12px" }, text: "Neutral entities (labelled)" }), chips(rec.neu));
        if (ents.children.length === 1) ents.appendChild(h("p", { class: "empty", text: "No entity labels for this summary." }));
        grid.appendChild(ents);
      } }];
      if (it && (summaries.gpt[method] || summaries.other[method])) {
        const src = summaries.gpt[method] ? summaries.gpt[method][app] : summaries.other[method][app];
        tabs.push({ id: "all", label: "All iterations", icon: "layers", count: src.length, render(p) {
          const all = card(null); p.appendChild(all);
          table(all, { caption: "All iterations", search: false, columns: [{ key: "iteration", label: "It.", num: true }, { key: "missing", label: "Missing entities", format: (v) => (v || []).join("; ") }, { key: "summary", label: "Summary", wrap: true }], rows: src, pageSize: 5 });
        } });
      }
      subtabs(host, tabs, { key: "explorer" });
    }
    renderControls();
    draw();
  }

  /* ---------------- Entity recall ---------------- */
  function recallSection(el, { meta, recall }) {
    const state = { app: meta.apps[0].id };
    el.appendChild(h("div", { class: "controls" }, select("App", meta.apps.map((a) => [a.id, a.name]), state.app, (v) => { state.app = v; draw(); })));
    const host = h("div");
    el.appendChild(host);
    function draw() {
      clear(host);
      const counts = Object.entries(recall.counts[state.app] || {}).sort((a, b) => b[1] - a[1]);
      const classes = recall.classes[state.app] || {};
      const name = appName(meta, state.app);
      const rows = recall.labelled.filter((r) => r.app === name);
      subtabs(host, [
        { id: "entities", label: "Entities", icon: "tag", count: counts.length, render(p) {
          const grid = h("div", { class: "grid split" });
          p.appendChild(grid);
          const c1 = card(null); grid.appendChild(c1);
          const top = counts.slice(0, 20);
          barChart(c1, { title: `Labelled entities in the ${name} subsample`, subtitle: `How many reviews mention each entity${counts.length > 20 ? " (top 20 of " + counts.length + ")" : ""}.`, categories: top.map((x) => x[0]), series: [{ name: "Reviews", values: top.map((x) => x[1]) }], categoryLabel: "Entity" });
          const c2 = titled("layers", "Entity classes", h("p", { class: "muted small", text: "The labelled entities, grouped into classes by the authors." }));
          grid.appendChild(c2);
          for (const [cls, list] of Object.entries(classes)) {
            const n = list.reduce((a, e) => a + ((recall.counts[state.app] || {})[e] || 0), 0);
            c2.appendChild(h("details", { class: "disclosure", style: { marginBottom: "8px" } }, h("summary", null, `${cls} `, h("span", { class: "muted small", text: `· ${list.length} entities · ${n} mentions` })), h("div", null, chips(list))));
          }
        } },
        { id: "labelled", label: "Labelled reviews", icon: "chat", count: rows.length, render(p) {
          const c3 = card(null); p.appendChild(c3);
          table(c3, { caption: "Labelled reviews", columns: [{ key: "rating", label: "★", num: true }, { key: "labels", label: "Labels: entity: detail", wrap: true, render: (r) => h("ul", { style: { margin: 0, paddingLeft: "1.1em" } }, r.labels.map((l) => h("li", { text: l }))), text: (r) => r.labels.join(" ") }, { key: "review", label: "Review", wrap: true }], rows, pageSize: 10 });
        } },
      ], { key: "recall" });
    }
    draw();
  }

  /* ---------------- Methods & files ---------------- */
  function methodsSection(el, { methods, readability }) {
    subtabs(el, [
      { id: "prompts", label: "Prompts", icon: "prompt", render(p) {
        const grid = h("div", { class: "grid cols-3" });
        p.appendChild(grid);
        for (const [k, label] of [["vanilla", "Vanilla prompt"], ["cod", "CoD prompt (original)"], ["codr", "CoDr prompt (for reviews)"]]) grid.appendChild(titled("prompt", label, h("pre", { class: "code text", text: methods.prompts[k] })));
        p.appendChild(titled("prompt", "Readability evaluation prompt (GPT-4 as judge)", h("pre", { class: "code text", text: readability.evalPrompt })));
      } },
      { id: "stats", label: "Statistical tests", icon: "chart", render(p) {
        const pics = titled("chart", "Welch's ANOVA and Games-Howell post-hoc results by iteration", h("p", { class: "muted small", text: "Screenshots from Other_LLMs_Entity_Analysis.R comparing entities and densities across GPT-4, Gemini and Llama. Select one to open it full size." }));
        pics.appendChild(h("div", { class: "gallery" }, ITS.map((i) => h("a", { href: `files/itr-${i}.png`, target: "_blank", rel: "noopener" }, h("img", { src: `files/itr-${i}.png`, alt: `Statistical test output for iteration ${i}`, loading: "lazy", style: { height: "220px" } }), h("div", { class: "small", style: { padding: "6px 8px" }, text: `Iteration ${i}` })))));
        p.appendChild(pics);
      } },
      { id: "downloads", label: "Downloads", icon: "download", render(p) {
        p.appendChild(card(null, docList([["Survey responses, session 1 (PDF)", "files/survey-responses-session-1.pdf"], ["Survey responses, session 2 (PDF)", "files/survey-responses-session-2.pdf"], ["Complete supplementary data (.zip)", "files/supplement-data.zip"]])));
      } },
    ], { key: "methods" });
  }

  Kit.boot({
    title: "CoDr review summarization",
    sections: [
      { id: "overview", label: "Overview", icon: "home", data: ["meta", "reviews", "summaries", "readability", "methods"], render: overview },
      { id: "reviews", label: "Reviews", icon: "chat", data: ["reviews", "sampled_reviews"], render: reviewsSection },
      { id: "density", label: "Entity density", icon: "layers", data: ["meta", "summaries"], render: densitySection },
      { id: "readability", label: "Readability", icon: "eye", data: ["meta", "readability"], render: readabilitySection },
      { id: "explorer", label: "Summary explorer", icon: "summary", data: ["meta", "summaries", "readability"], render: explorer },
      { id: "recall", label: "Entity recall", icon: "target", data: ["meta", "recall"], render: recallSection },
      { id: "methods", label: "Prompts & files", icon: "prompt", data: ["methods", "readability"], render: methodsSection },
    ],
  });
})();

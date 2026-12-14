#!/usr/bin/env python3
"""Build the dashboard data for asej-codr-rev-summ.

Reads ../data/Supplement Data.zip (never extracted to disk) and writes
  site/data/*.json   – data the page loads
  site/files/*       – images, PDFs and the original zip, served for download

Usage:  python dashboard/build_data.py   (from the project root or anywhere)
"""
from __future__ import annotations

import csv
import io
import json
import re
import shutil
import zipfile
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ZIP = HERE.parent / "data" / "Supplement Data.zip"
OUT = HERE / "site" / "data"
FILES = HERE / "site" / "files"
ROOT = "Data/"

APPS = ["acorn", "robinhood", "calm", "headspace", "bumble", "tinder", "lyft", "uber"]
DOMAIN = {"acorn": "Investing", "robinhood": "Investing", "calm": "Mental health", "headspace": "Mental health",
          "bumble": "Dating", "tinder": "Dating", "lyft": "Ride hailing", "uber": "Ride hailing"}
NAME = {"acorn": "Acorns", "robinhood": "Robinhood", "calm": "Calm", "headspace": "Headspace",
        "bumble": "Bumble", "tinder": "Tinder", "lyft": "Lyft", "uber": "Uber"}


def read_text(z: zipfile.ZipFile, name: str) -> str:
    return z.read(ROOT + name).decode("utf-8-sig")


def read_csv(z, name):
    return list(csv.DictReader(io.StringIO(read_text(z, name))))


def split_list(v: str | None) -> list[str]:
    if not v:
        return []
    return [p.strip(" ,;") for p in re.split(r";", v) if p.strip(" ,;")]


def loads_lenient(text: str):
    """json.loads that tolerates trailing commas (some source files have them)."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return json.loads(re.sub(r",(\s*[\]}])", r"\1", text))


def num(v):
    try:
        f = float(v)
        return int(f) if f.is_integer() else round(f, 6)
    except (TypeError, ValueError):
        return None


def parse_date(v: str) -> str | None:
    for fmt in ("%Y-%m-%d %H:%M:%S", "%m/%d/%Y %H:%M", "%m/%d/%Y%I:%M:%S %p", "%m/%d/%Y %I:%M:%S %p"):
        try:
            return datetime.strptime(v.strip(), fmt).date().isoformat()
        except ValueError:
            pass
    return None


def dump(name, obj):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  data/{name}.json  {(OUT / f'{name}.json').stat().st_size / 1024:,.0f} KB")


def build_reviews(z):
    apps = []
    sampled_rows = []
    for app in APPS:
        dom_dir = {"Investing": "investing", "Mental health": "mentalhealth", "Dating": "dating", "Ride hailing": "ridehailing"}[DOMAIN[app]]
        raw = read_csv(z, f"data/reviews/raw reviews/{dom_dir}/{app}.csv")
        ratings = Counter(int(r["rating"]) for r in raw if r.get("rating"))
        dates = sorted(d for d in (parse_date(r["date"]) for r in raw) if d)
        by_month = Counter(d[:7] for d in dates)
        responded = sum(1 for r in raw if (r.get("developerResponse") or "").strip() not in ("", "nan"))
        sampled = read_csv(z, f"data/reviews/sampled for summarization/{app}.csv")
        s_ratings = Counter(int(r["rating"]) for r in sampled if r.get("rating"))
        for r in sampled:
            sampled_rows.append({"app": NAME[app], "date": parse_date(r["date"]) or r["date"], "rating": num(r["rating"]), "review": r["review"].strip()})
        apps.append({
            "id": app, "name": NAME[app], "domain": DOMAIN[app], "raw": len(raw), "sampled": len(sampled),
            "ratings": [ratings.get(i, 0) for i in range(1, 6)], "sampledRatings": [s_ratings.get(i, 0) for i in range(1, 6)],
            "first": dates[0] if dates else None, "last": dates[-1] if dates else None,
            "devResponses": responded, "byMonth": sorted(by_month.items()),
            "meanRating": round(sum(k * v for k, v in ratings.items()) / max(1, sum(ratings.values())), 2),
        })
    dump("reviews", {"apps": apps})
    dump("sampled_reviews", sampled_rows)
    return apps


def build_summaries(z):
    out = {"gpt": {}, "baselines": {}, "other": {}, "density": []}
    for method in ("cod", "codr"):
        for r in read_csv(z, f"data/summaries/all_apps_{method}.csv"):
            app = r["apps"].strip().lower()
            out["gpt"].setdefault(method, {}).setdefault(app, []).append({
                "iteration": num(r["Iteration turn"]), "summary": r["Denser_Summary"].strip(),
                "missing": split_list(r["Missing_Entities"]), "pos": split_list(r["pos_ents"]),
                "neg": split_list(r["neg_ents"]), "neu": split_list(r["neu_ents"]),
                "entities": num(r["#entities"]), "density": num(r["entity density"]), "tokens": num(r["#tokens"]), "rawTokens": num(r["#raw_tokens"]),
            })
    for method in ("vanilla", "tfidf"):
        for r in read_csv(z, f"data/summaries/all_apps_{method}.csv"):
            app = r["apps"].strip().lower()
            out["baselines"].setdefault(method, {})[app] = {
                "summary": r["summary"].strip(), "pos": split_list(r["pos_ents"]), "neg": split_list(r["neg_ents"]), "neu": split_list(r["neu_ents"]),
                "entities": num(r["#entities"]), "density": num(r["entity density"]), "tokens": num(r["#tokens"]), "rawTokens": num(r["#raw_tokens"]),
            }
    for model in ("gemini", "llama"):
        for app in APPS:
            items = json.loads(read_text(z, f"data/summaries/{model}-summaries/{app}.json"))
            out["other"].setdefault(model, {})[app] = [{
                "iteration": num(it.get("Iteration turn")), "summary": str(it.get("Denser_Summary", "")).strip(),
                "missing": [str(m) for m in (it.get("Missing_Entities") or [])],
            } for it in items]
    for r in read_csv(z, "data/summaries/other-llms-ents-density-len-v1.csv"):
        out["density"].append({"model": r["model"], "app": r["app"].lower(), "iteration": num(r["itr"]), "entities": num(r["ents"]), "tokens": num(r["tokens"]), "density": num(r["density"])})
    dump("summaries", out)


def build_readability(z):
    scores = []
    base = ROOT + "data/gpt-readability_eval-prompt/gpt-eval/summaries/"
    for name in z.namelist():
        if not name.startswith(base) or not name.endswith(".json"):
            continue
        method, folder, fname = name[len(base):].split("/")
        if "__" in folder:
            app, it = folder.split("__")
            it = int(it)
        else:
            app, it = folder, None
        metric = "fluency" if fname.startswith("fluency") else "coherence"
        choices = json.loads(z.read(name).decode("utf-8-sig"))
        vals, analysis = [], ""
        for c in choices:
            m = re.search(r"Rating:\s*([\d.]+)", c.get("content", ""))
            if m:
                vals.append(float(m.group(1)))
            analysis = analysis or re.sub(r"\s*Rating:\s*[\d.]+\s*$", "", c.get("content", "")).replace("Analysis:", "").strip()
        scores.append({"method": method, "app": app.lower(), "iteration": it, "metric": metric,
                       "score": round(sum(vals) / len(vals), 3) if vals else None, "analysis": analysis})
    survey = [
        {"app": r["App"].strip().lower(), "participant": r["ID"].strip(), "it3": r["3rd"].strip(), "it4": r["4th"].strip(), "it5": r["5th"].strip()}
        for r in read_csv(z, "data/survey/survey-results.csv") if r.get("App", "").strip()
    ]
    factors = json.loads(read_text(z, "data/gpt-readability_eval-prompt/readability_factors.json"))
    dump("readability", {"scores": sorted(scores, key=lambda s: (s["method"], s["app"], s["iteration"] or 0, s["metric"])),
                         "survey": survey, "factors": {k: factors[k] for k in ("fluency", "Structure and Coherence") if k in factors},
                         "evalPrompt": read_text(z, "data/gpt-readability_eval-prompt/readability.txt")})


def build_recall(z):
    base = "data/reviews/sampled for summarization/subsamples for recall analysis/"
    counts, classes = {}, {}
    for app in APPS:
        counts[app] = loads_lenient(read_text(z, f"{base}labelled entities count/{app}.json"))
        classes[app] = loads_lenient(read_text(z, f"{base}labelled entitities classes/{app}_classes.json"))
    labelled = [{"app": NAME.get(r["app"].strip().lower(), r["app"]), "rating": num(r["rating"]),
                 "labels": [l.strip() for l in r["label"].strip().splitlines() if l.strip()], "review": r["review"].strip()}
                for r in read_csv(z, base + "all_apps_labelled.csv")]
    dump("recall", {"counts": counts, "classes": classes, "labelled": labelled})


def build_methods(z):
    prompts = {k: read_text(z, f"data/prompts/{k}.txt").strip() for k in ("vanilla", "cod", "codr")}
    dump("methods", {"prompts": prompts, "readme": read_text(z, "README.md")})


def copy_files(z):
    if FILES.exists():
        shutil.rmtree(FILES)
    FILES.mkdir(parents=True)
    wanted = {
        "pics/itr-1.png": "itr-1.png", "pics/itr-2.png": "itr-2.png", "pics/itr-3.png": "itr-3.png",
        "pics/itr-4.png": "itr-4.png", "pics/itr-5.png": "itr-5.png",
        "data/survey/survey-responses-session-1.pdf": "survey-responses-session-1.pdf",
        "data/survey/survey-responses-session-2.pdf": "survey-responses-session-2.pdf",
    }
    for src, dst in wanted.items():
        (FILES / dst).write_bytes(z.read(ROOT + src))
    shutil.copyfile(ZIP, FILES / "supplement-data.zip")
    print(f"  files/  {len(wanted) + 1} files")


def main():
    print(f"Reading {ZIP.relative_to(HERE.parent)}")
    with zipfile.ZipFile(ZIP) as z:
        apps = build_reviews(z)
        build_summaries(z)
        build_readability(z)
        build_recall(z)
        build_methods(z)
        copy_files(z)
    dump("meta", {"apps": [{"id": a["id"], "name": a["name"], "domain": a["domain"]} for a in apps],
                  "builtFrom": ZIP.name, "zipBytes": ZIP.stat().st_size})
    print("Done.")


if __name__ == "__main__":
    main()

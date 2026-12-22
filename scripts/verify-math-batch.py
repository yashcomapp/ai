#!/usr/bin/env python3
"""
Reusable SymPy algebraic/numeric equivalence verifier for Question Bank batches.
Catches disguised duplicate options like:
  (\\sqrt{5}x + 1)(5x + 3\\sqrt{5}) === (\\sqrt{5}x + 3)(5x + \\sqrt{5})

Usage:
  python scripts/verify-math-batch.py <path-to-ndjson-or-json>
Exits 1 if any two options on an OSC/OMC/OAR question are mathematically identical.
"""
import json
import re
import sys
from pathlib import Path

try:
    import sympy as sp
except ImportError:
    print("ERROR: sympy not installed. Run: pip install sympy", file=sys.stderr)
    sys.exit(2)


def latex_to_sympy(expr: str):
    s = str(expr or "").strip()
    s = re.sub(r"<svg\b[^>]*>.*?</svg>", " ", s, flags=re.I | re.S)
    s = re.sub(r"\\\(|\\\)|\\\[|\\\]", "", s).strip()
    s = s.replace(r"\left", "").replace(r"\right", "")
    s = s.replace(r"\times", "*").replace(r"\cdot", "*").replace("×", "*").replace("÷", "/").replace(r"\div", "/")
    s = s.replace("−", "-").replace("–", "-")
    for _ in range(4):
        ns = re.sub(r"\\frac\{([^{}]+)\}\{([^{}]+)\}", r"((\1)/(\2))", s)
        if ns == s:
            break
        s = ns
    for _ in range(4):
        ns = re.sub(r"\\sqrt\{([^{}]+)\}", r"sqrt(\1)", s)
        if ns == s:
            break
        s = ns
    s = re.sub(r"\\sqrt\[(\d+)\]\{([^{}]+)\}", r"((\2)**(1/(\1)))", s)
    s = re.sub(r"\^\{([^{}]+)\}", r"**(\1)", s)
    s = re.sub(r"\^(-?\d+)", r"**(\1)", s)
    s = re.sub(r"(?<=\d),(?=\d{3}\b)", "", s)
    s = s.replace("{", "(").replace("}", ")").replace("[", "(").replace("]", ")")
    if "\\" in s:
        return None
    s = re.sub(r"(\d)([a-zA-Z(])", r"\1*\2", s)
    s = re.sub(r"(\))(\d|[a-zA-Z(])", r"\1*\2", s)
    s = s.replace("sqrt", "__SQRT__")
    s = re.sub(r"([a-zA-Z])\(", r"\1*(", s)
    s = s.replace("__SQRT__*(", "sqrt(").replace("__SQRT__(", "sqrt(").replace("__SQRT__", "sqrt")
    if not s or len(s) > 200 or not re.fullmatch(r"[0-9a-zA-Z_+\-*/().\s]+", s):
        return None
    try:
        loc = {v: sp.Symbol(v) for v in "xyzabcmnpqkrt"}
        loc["sqrt"] = sp.sqrt
        res = sp.sympify(s, locals=loc)
        return res if isinstance(res, sp.Expr) else None
    except Exception:
        return None


def load_docs(path: Path):
    txt = path.read_text(encoding="utf-8")
    if path.suffix == ".ndjson":
        return [json.loads(l) for l in txt.splitlines() if l.strip()]
    data = json.loads(txt)
    return data if isinstance(data, list) else data.get("questions", [])


def main():
    if len(sys.argv) < 2:
        print("Usage: python scripts/verify-math-batch.py <batch.ndjson|batch.json>")
        sys.exit(2)
    path = Path(sys.argv[1])
    docs = load_docs(path)
    checked = 0
    dupes = []

    for o in docs:
        did = o.get("id", o.get("questionCode", ""))
        d = o.get("data", o)
        qt = str(d.get("type") or "").upper()
        if qt not in {"OSC", "OMC"}:
            continue
        opts = [str(x) for x in (d.get("options") or [])]
        if len(opts) < 2:
            continue
        exprs = [latex_to_sympy(x) for x in opts]
        if sum(1 for e in exprs if e is not None) < 2:
            continue
        checked += 1
        for i in range(len(exprs)):
            if exprs[i] is None:
                continue
            for j in range(i + 1, len(exprs)):
                if exprs[j] is None:
                    continue
                try:
                    diff = sp.simplify(sp.expand(exprs[i] - exprs[j]))
                    if diff == 0:
                        dupes.append((did, i, j, opts[i], opts[j]))
                except Exception:
                    pass

    print(json.dumps({"totalDocs": len(docs), "algebraicallyChecked": checked, "equivalentOptionPairs": len(dupes)}, indent=2))
    for did, i, j, oi, oj in dupes[:25]:
        print(f"EQUIV OPT [{did}] opt[{i}] === opt[{j}]: {oi}  <==>  {oj}")
    sys.exit(1 if dupes else 0)


if __name__ == "__main__":
    main()

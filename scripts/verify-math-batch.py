#!/usr/bin/env python3
"""
Fast SymPy algebraic/numeric equivalence verifier for Question Bank batches.
Catches disguised duplicate options like:
  (\\sqrt{5}x + 1)(5x + 3\\sqrt{5}) === (\\sqrt{5}x + 3)(5x + \\sqrt{5})

Uses a fast numerical probe at fixed transcendental-like points first, then confirms
exact symbolic equivalence with sp.expand(e1 - e2) == 0 (never hangs on large exponents).
Skips OMC (multi-select questions intentionally include equivalent representations).

Usage:
  python scripts/verify-math-batch.py <path-to-ndjson-or-json>
Exits 1 if any two options on an OSC question are mathematically identical.
"""
import json
import math
import re
import sys
from pathlib import Path

try:
    import sympy as sp
except ImportError:
    print("ERROR: sympy not installed. Run: pip install sympy", file=sys.stderr)
    sys.exit(2)

PROBE_VALUES = [
    {"x": 1.37, "y": 2.11, "z": 0.73, "a": 1.91, "b": 2.57, "c": 0.89, "m": 1.43, "n": 2.29, "p": 1.67, "q": 0.61, "k": 2.03, "r": 1.19, "t": 1.53},
    {"x": 2.71, "y": 0.83, "z": 1.97, "a": 0.67, "b": 1.79, "c": 2.33, "m": 2.17, "n": 0.97, "p": 2.41, "q": 1.31, "k": 0.79, "r": 2.63, "t": 0.91},
]

SYMBOLS = {v: sp.Symbol(v) for v in "xyzabcmnpqkrt"}
LOCALS = {**SYMBOLS, "sqrt": sp.sqrt}


def latex_to_sympy(expr: str):
    s = str(expr or "").strip()
    if len(s) > 160:
        return None
    s = re.sub(r"<svg\b[^>]*>.*?</svg>", " ", s, flags=re.I | re.S)
    s = re.sub(r"\\\(|\\\)|\\\[|\\\]", "", s).strip()
    # Skip statistics class intervals like "10-20" or "\(20 - 40\)" (not subtraction!)
    if re.fullmatch(r"\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?", s):
        return None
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
    # Skip expressions with huge literal exponents (e.g. **100) that can blow up expand()
    for m_exp in re.finditer(r"\*\*\(?(-?\d+)\)?", s):
        if abs(int(m_exp.group(1))) > 15:
            return None
    s = re.sub(r"(?<=\d),(?=\d{3}\b)", "", s)
    s = s.replace("{", "(").replace("}", ")").replace("[", "(").replace("]", ")")
    if "\\" in s or not s or not re.fullmatch(r"[0-9a-zA-Z_+\-*/().\s]+", s):
        return None
    s = re.sub(r"(\d)([a-zA-Z(])", r"\1*\2", s)
    s = re.sub(r"(\))(\d|[a-zA-Z(])", r"\1*\2", s)
    s = s.replace("sqrt", "__SQRT__")
    s = re.sub(r"([a-zA-Z])\(", r"\1*(", s)
    s = s.replace("__SQRT__*(", "sqrt(").replace("__SQRT__(", "sqrt(").replace("__SQRT__", "sqrt")
    # Require that every identifier is either sqrt or a single-letter symbol in SYMBOLS
    for tok in re.findall(r"[a-zA-Z_]+", s):
        if tok != "sqrt" and tok not in SYMBOLS:
            return None
    try:
        res = sp.sympify(s, locals=LOCALS)
        return res if isinstance(res, sp.Expr) else None
    except Exception:
        return None


def probe_match(e1, e2) -> bool:
    for pv in PROBE_VALUES:
        try:
            v1 = complex(e1.subs(pv).evalf())
            v2 = complex(e2.subs(pv).evalf())
            if not (math.isfinite(v1.real) and math.isfinite(v1.imag) and math.isfinite(v2.real) and math.isfinite(v2.imag)):
                return False
            scale = max(1.0, abs(v1), abs(v2))
            if abs(v1 - v2) > 1e-6 * scale:
                return False
        except Exception:
            return False
    return True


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
        if qt != "OSC":
            continue
        text_low = str(d.get("text") or "").lower()
        if any(w in text_low for w in (
            "standard form", "simplest", "equivalent", "lowest terms",
            "prime factor", "scientific notation", "expanded form", "factoris", "factoriz",
            "identity", "written as", "express ", "rewrite ", "in the form",
        )):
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
                if not probe_match(exprs[i], exprs[j]):
                    continue
                try:
                    if sp.expand(exprs[i] - exprs[j]) == 0:
                        dupes.append((did, str(d.get("correctAnswer") or ""), i, j, opts[i], opts[j]))
                except Exception:
                    dupes.append((did, str(d.get("correctAnswer") or ""), i, j, opts[i], opts[j]))

    print(json.dumps({"totalDocs": len(docs), "algebraicallyChecked": checked, "equivalentOptionPairs": len(dupes)}, indent=2))
    for did, ca, i, j, oi, oj in dupes[:40]:
        print(f"EQUIV OPT [{did}] (ca={ca}) opt[{i}] === opt[{j}]: {oi}  <==>  {oj}")
    sys.exit(1 if dupes else 0)


if __name__ == "__main__":
    main()

"""
Deterministic heuristic static metric-to-line risk localization.

IMPORTANT:
The trained DefectLens ML models predict defects at the MODULE level using 21 static
code metrics, and SHAP values explain those module-level metric contributions.
This module maps McCabe (v(g), ev(g), iv(g), branchCount) and Halstead (n, d, e,
total_op, total_opnd) constructs onto individual physical lines as clearly labeled
HEURISTIC RISK INDICATORS — not exact line-level defect probabilities.
"""
import ast
import io
import keyword
import re
import tokenize
from typing import Any, Dict, List, Optional, Set, Tuple

from app.extraction.clike_metrics import LANGUAGE_KEYWORDS, MULTI_CHAR_OPS, SINGLE_CHAR_OPS
from app.extraction.python_metrics import CONTROL_KEYWORDS


def _analyze_python_lines(source_code: str) -> Dict[int, Dict[str, Any]]:
    lines = source_code.splitlines()
    per_line: Dict[int, Dict[str, Any]] = {
        idx: {"triggers": [], "metrics": set(), "depth": 0}
        for idx in range(1, len(lines) + 1)
    }

    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return per_line

    def _has_call(node: ast.AST) -> bool:
        return any(isinstance(c, ast.Call) for c in ast.walk(node))

    class Visitor(ast.NodeVisitor):
        def __init__(self):
            self.depth = 0
            self.loop_depth = 0

        def _add(self, lineno: int, trigger: str, metrics: List[str]):
            if 1 <= lineno <= len(lines):
                entry = per_line[lineno]
                if trigger not in entry["triggers"]:
                    entry["triggers"].append(trigger)
                entry["metrics"].update(metrics)
                entry["depth"] = max(entry["depth"], self.depth)

        def visit_If(self, node: ast.If):
            self.depth += 1
            msg = f"Conditional branch (nesting depth {self.depth})"
            metrics = ["v_g", "branchcount"]
            if _has_call(node.test):
                msg += " with function call"
                metrics.append("iv_g")
            self._add(node.lineno, msg, metrics)
            self.generic_visit(node)
            self.depth -= 1

        def visit_For(self, node: ast.For):
            self.depth += 1
            self.loop_depth += 1
            self._add(node.lineno, f"Loop control structure (nesting depth {self.depth})", ["v_g", "branchcount"])
            self.generic_visit(node)
            self.loop_depth -= 1
            self.depth -= 1

        def visit_AsyncFor(self, node: ast.AsyncFor):
            self.visit_For(node)

        def visit_While(self, node: ast.While):
            self.depth += 1
            self.loop_depth += 1
            self._add(node.lineno, f"While loop condition (nesting depth {self.depth})", ["v_g", "branchcount"])
            self.generic_visit(node)
            self.loop_depth -= 1
            self.depth -= 1

        def visit_ExceptHandler(self, node: ast.ExceptHandler):
            self.depth += 1
            self._add(node.lineno, f"Exception handler branch (depth {self.depth})", ["v_g", "ev_g"])
            self.generic_visit(node)
            self.depth -= 1

        def visit_BoolOp(self, node: ast.BoolOp):
            if len(node.values) >= 2:
                self._add(
                    node.lineno,
                    f"Compound boolean logic ({len(node.values)} clauses)",
                    ["v_g", "branchcount"],
                )
            self.generic_visit(node)

        def visit_IfExp(self, node: ast.IfExp):
            self._add(node.lineno, "Inline conditional expression", ["v_g", "branchcount"])
            self.generic_visit(node)

        def visit_Break(self, node: ast.Break):
            self._add(node.lineno, "Unstructured loop exit (break)", ["ev_g"])

        def visit_Continue(self, node: ast.Continue):
            self._add(node.lineno, "Unstructured loop jump (continue)", ["ev_g"])

        def visit_Raise(self, node: ast.Raise):
            self._add(node.lineno, "Exception raise control transfer", ["ev_g"])

        def visit_Return(self, node: ast.Return):
            if self.loop_depth > 0 or self.depth >= 2:
                self._add(node.lineno, "Early/nested return path", ["ev_g"])
            self.generic_visit(node)

    Visitor().visit(tree)

    # Halstead per-line token density
    op_counts: Dict[int, int] = {}
    opnd_counts: Dict[int, int] = {}
    ignored = {tokenize.ENCODING, tokenize.NL, tokenize.NEWLINE, tokenize.INDENT, tokenize.DEDENT, tokenize.ENDMARKER, tokenize.COMMENT}
    try:
        for tok in tokenize.generate_tokens(io.StringIO(source_code).readline):
            if tok.type in ignored:
                continue
            ln = tok.start[0]
            if tok.type == tokenize.OP or (tok.type == tokenize.NAME and (keyword.iskeyword(tok.string) or tok.string in CONTROL_KEYWORDS)):
                op_counts[ln] = op_counts.get(ln, 0) + 1
            elif tok.type in (tokenize.NAME, tokenize.NUMBER, tokenize.STRING):
                opnd_counts[ln] = opnd_counts.get(ln, 0) + 1
    except tokenize.TokenError:
        pass

    for ln in range(1, len(lines) + 1):
        tot = op_counts.get(ln, 0) + opnd_counts.get(ln, 0)
        if tot >= 14:
            per_line[ln]["triggers"].append(f"High Halstead token density ({tot} operators/operands)")
            per_line[ln]["metrics"].update(["n", "d", "e", "total_op", "total_opnd"])
        elif tot >= 10:
            per_line[ln]["triggers"].append(f"Elevated Halstead token density ({tot} tokens)")
            per_line[ln]["metrics"].update(["n", "d"])

    return per_line


def _analyze_clike_lines(source_code: str, language: str) -> Dict[int, Dict[str, Any]]:
    lines = source_code.splitlines()
    per_line: Dict[int, Dict[str, Any]] = {
        idx: {"triggers": [], "metrics": set(), "depth": 0}
        for idx in range(1, len(lines) + 1)
    }
    keywords = LANGUAGE_KEYWORDS.get(language, LANGUAGE_KEYWORDS["c"])

    # Compute line-by-line heuristic triggers using comment/string-aware scanning
    in_block_comment = False
    brace_depth = 0

    for idx, raw_line in enumerate(lines, start=1):
        stripped = raw_line.strip()
        if not stripped:
            continue

        # Strip block/line comments and string literals on this line cleanly for scanning
        cleaned_chars = []
        j = 0
        n = len(raw_line)
        while j < n:
            if in_block_comment:
                if raw_line.startswith("*/", j):
                    in_block_comment = False
                    j += 2
                else:
                    j += 1
                continue
            if raw_line.startswith("/*", j):
                in_block_comment = True
                j += 2
                continue
            if raw_line.startswith("//", j):
                break
            if raw_line[j] in ('"', "'", "`"):
                q = raw_line[j]
                j += 1
                while j < n:
                    if raw_line[j] == "\\":
                        j += 2
                        continue
                    if raw_line[j] == q:
                        j += 1
                        break
                    j += 1
                cleaned_chars.append(" STR ")
                continue
            cleaned_chars.append(raw_line[j])
            j += 1

        code_part = "".join(cleaned_chars).strip()
        if not code_part:
            continue

        open_braces = code_part.count("{")
        close_braces = code_part.count("}")
        effective_depth = max(0, brace_depth - close_braces)

        # Count tokens on line
        words = re.findall(r"[A-Za-z_$][A-Za-z0-9_$]*", code_part)
        ops_multi = sum(code_part.count(op) for op in ("&&", "||", "==", "!=", "<=", ">=", "->", "::"))
        ops_single = sum(1 for c in code_part if c in SINGLE_CHAR_OPS)
        token_density = len(words) + ops_multi + ops_single

        entry = per_line[idx]
        branch_match = re.search(r"\b(if|for|while|switch|catch|case)\b", code_part)
        if branch_match:
            kw = branch_match.group(1)
            depth_label = effective_depth + 1
            msg = f"Control-flow '{kw}' branch (nesting depth {depth_label})"
            metrics = ["v_g", "branchcount"]
            if re.search(r"[A-Za-z_$][A-Za-z0-9_$]*\s*\(", re.sub(r"\b(if|for|while|switch|catch)\s*\(", "", code_part)):
                msg += " with call expression"
                metrics.append("iv_g")
            entry["triggers"].append(msg)
            entry["metrics"].update(metrics)
            entry["depth"] = max(entry["depth"], depth_label)

        bool_count = code_part.count("&&") + code_part.count("||") + code_part.count("?")
        if bool_count >= 1:
            entry["triggers"].append(f"Compound boolean / ternary decision ({bool_count} operator(s))")
            entry["metrics"].update(["v_g", "branchcount"])
            entry["depth"] = max(entry["depth"], effective_depth + 1)

        unstructured = re.search(r"\b(break|continue|goto|throw)\b", code_part)
        if unstructured:
            entry["triggers"].append(f"Unstructured control jump ({unstructured.group(1)})")
            entry["metrics"].add("ev_g")
            entry["depth"] = max(entry["depth"], effective_depth)
        elif re.search(r"\breturn\b", code_part) and effective_depth >= 2:
            entry["triggers"].append(f"Nested early return (depth {effective_depth})")
            entry["metrics"].add("ev_g")
            entry["depth"] = max(entry["depth"], effective_depth)

        if token_density >= 16:
            entry["triggers"].append(f"High Halstead token density ({token_density} tokens)")
            entry["metrics"].update(["n", "d", "e", "total_op", "total_opnd"])
        elif token_density >= 12:
            entry["triggers"].append(f"Elevated Halstead token density ({token_density} tokens)")
            entry["metrics"].update(["n", "d"])

        brace_depth = max(0, brace_depth + open_braces - close_braces)

    return per_line


def analyze_source_lines(
    source_code: str,
    language: str,
    positive_shap_metrics: Optional[List[str]] = None,
) -> Dict[str, Any]:
    lang = language.lower().strip()
    lines = source_code.replace("\r\n", "\n").split("\n")

    if lang == "python":
        per_line = _analyze_python_lines(source_code)
    else:
        norm_lang = "javascript" if lang == "typescript" else lang
        per_line = _analyze_clike_lines(source_code, norm_lang)

    pos_set: Set[str] = set(positive_shap_metrics or [])

    highlighted = []
    high_cnt = 0
    med_cnt = 0

    for ln_no in range(1, len(lines) + 1):
        info = per_line.get(ln_no, {"triggers": [], "metrics": set(), "depth": 0})
        triggers: List[str] = info["triggers"]
        metrics: Set[str] = info["metrics"]
        depth: int = info["depth"]

        if not triggers:
            continue

        # Deterministic severity rule (heuristic):
        # High: >=2 triggers on the line OR deep nesting (>=3) with a trigger
        if len(triggers) >= 2 or depth >= 3:
            level = "high"
            high_cnt += 1
        else:
            level = "medium"
            med_cnt += 1

        matched_list = sorted(metrics)
        shap_overlap = sorted(metrics & pos_set)
        reason = "; ".join(triggers)
        if matched_list:
            reason += f" [Metrics: {', '.join(matched_list)}]"
        if shap_overlap:
            reason += f" — aligns with positive module SHAP driver(s): {', '.join(shap_overlap)}"

        highlighted.append({
            "lineNumber": ln_no,
            "level": level,
            "reason": reason,
            "matchedMetrics": matched_list,
        })

    total_lines = len(lines)
    return {
        "method": "Heuristic Static Metric-to-Line Mapping",
        "disclaimer": (
            "The trained DefectLens ML models predict defects at the module level using static software metrics, "
            "and SHAP attributes feature importance at the module level. Highlighted lines below are deterministic "
            "heuristic risk indicators marking complexity and Halstead constructs—not exact line-level defect probabilities."
        ),
        "summary": {
            "totalLines": total_lines,
            "highRiskLines": high_cnt,
            "mediumRiskLines": med_cnt,
            "normalLines": max(0, total_lines - high_cnt - med_cnt),
        },
        "highlightedLines": highlighted,
    }

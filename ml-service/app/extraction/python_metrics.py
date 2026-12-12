"""
Deterministic Python (.py) static code metric extractor using Python's built-in
ast and tokenize modules. Maps directly to the 21 NASA Promise static metrics.
"""
import ast
import io
import keyword
import math
import tokenize
from typing import Dict


CONTROL_KEYWORDS = {
    "if", "elif", "else", "for", "while", "def", "class", "return", "import",
    "from", "as", "try", "except", "finally", "with", "yield", "lambda",
    "and", "or", "not", "in", "is", "assert", "del", "pass", "break",
    "continue", "raise", "global", "nonlocal", "async", "await",
}


class _McCabeVisitor(ast.NodeVisitor):
    def __init__(self):
        self.decisions = 0
        self.unstructured = 0
        self.design_decisions = 0
        self._loop_depth = 0

    def _has_call(self, node: ast.AST) -> bool:
        return any(isinstance(child, ast.Call) for child in ast.walk(node))

    def _record_decision(self, node: ast.AST):
        self.decisions += 1
        if self._has_call(node):
            self.design_decisions += 1

    def visit_If(self, node: ast.If):
        self._record_decision(node.test)
        self.generic_visit(node)

    def visit_IfExp(self, node: ast.IfExp):
        self._record_decision(node.test)
        self.generic_visit(node)

    def visit_For(self, node: ast.For):
        self._record_decision(node.iter)
        self._loop_depth += 1
        self.generic_visit(node)
        self._loop_depth -= 1

    def visit_AsyncFor(self, node: ast.AsyncFor):
        self._record_decision(node.iter)
        self._loop_depth += 1
        self.generic_visit(node)
        self._loop_depth -= 1

    def visit_While(self, node: ast.While):
        self._record_decision(node.test)
        self._loop_depth += 1
        self.generic_visit(node)
        self._loop_depth -= 1

    def visit_ExceptHandler(self, node: ast.ExceptHandler):
        self._record_decision(node)
        self.generic_visit(node)

    def visit_With(self, node: ast.With):
        self._record_decision(node)
        self.generic_visit(node)

    def visit_AsyncWith(self, node: ast.AsyncWith):
        self._record_decision(node)
        self.generic_visit(node)

    def visit_BoolOp(self, node: ast.BoolOp):
        extra = max(0, len(node.values) - 1)
        self.decisions += extra
        if self._has_call(node):
            self.design_decisions += extra
        self.generic_visit(node)

    def visit_comprehension(self, node: ast.comprehension):
        self.decisions += 1 + len(node.ifs)
        if self._has_call(node.iter) or any(self._has_call(cond) for cond in node.ifs):
            self.design_decisions += 1
        self.generic_visit(node)

    def visit_Break(self, node: ast.Break):
        self.unstructured += 1

    def visit_Continue(self, node: ast.Continue):
        self.unstructured += 1

    def visit_Raise(self, node: ast.Raise):
        self.unstructured += 1

    def visit_Return(self, node: ast.Return):
        if self._loop_depth > 0:
            self.unstructured += 1
        self.generic_visit(node)


def extract_python_metrics(source_code: str) -> Dict[str, float]:
    """
    Extract the 21 normalized static metrics from Python source code.
    Raises ValueError on syntax/tokenization errors instead of fabricating values.
    """
    if not source_code or not source_code.strip():
        raise ValueError("Uploaded Python file is empty.")

    try:
        tree = ast.parse(source_code)
    except SyntaxError as exc:
        raise ValueError(f"Invalid Python syntax at line {exc.lineno}: {exc.msg}") from exc

    lines = source_code.splitlines()
    total_loc = len(lines)

    code_lines = set()
    comment_lines = set()
    operators = []
    operands = []

    ignored_tokens = {
        tokenize.ENCODING, tokenize.NL, tokenize.NEWLINE,
        tokenize.INDENT, tokenize.DEDENT, tokenize.ENDMARKER,
    }

    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(source_code).readline))
    except tokenize.TokenError as exc:
        raise ValueError(f"Failed to tokenize Python source: {exc}") from exc

    for tok in tokens:
        ttype = tok.type
        tstr = tok.string
        start_line = tok.start[0]
        end_line = tok.end[0]

        if ttype == tokenize.COMMENT:
            comment_lines.add(start_line)
            continue
        if ttype in ignored_tokens:
            continue

        for ln in range(start_line, end_line + 1):
            code_lines.add(ln)

        if ttype == tokenize.OP:
            operators.append(tstr)
        elif ttype == tokenize.NAME:
            if keyword.iskeyword(tstr) or tstr in CONTROL_KEYWORDS:
                operators.append(tstr)
            else:
                operands.append(tstr)
        elif ttype in (tokenize.NUMBER, tokenize.STRING):
            operands.append(tstr)

    blank_lines = sum(1 for idx, ln in enumerate(lines, start=1) if not ln.strip())
    code_and_comment = len(code_lines & comment_lines)
    pure_code_lines = len(code_lines)

    visitor = _McCabeVisitor()
    visitor.visit(tree)

    vg = float(1 + visitor.decisions)
    evg = float(min(vg, 1 + visitor.unstructured))
    ivg = float(min(vg, 1 + visitor.design_decisions))
    branch_count = float(2 * vg - 1)

    n1 = float(len(set(operators)))
    n2 = float(len(set(operands)))
    N1 = float(len(operators))
    N2 = float(len(operands))

    N = N1 + N2
    vocab = n1 + n2
    V = N * math.log2(vocab) if vocab > 1 and N > 0 else 0.0
    D = (n1 / 2.0) * (N2 / n2) if n2 > 0 else 0.0
    L = (1.0 / D) if D > 0 else (1.0 if N > 0 else 0.0)
    I = L * V
    E = D * V
    B = V / 3000.0
    T = E / 18.0

    return {
        "loc": float(total_loc),
        "v_g": round(vg, 4),
        "ev_g": round(evg, 4),
        "iv_g": round(ivg, 4),
        "n": round(N, 4),
        "v": round(V, 4),
        "l": round(L, 4),
        "d": round(D, 4),
        "i": round(I, 4),
        "e": round(E, 4),
        "b": round(B, 4),
        "t": round(T, 4),
        "locode": float(pure_code_lines),
        "locomment": float(len(comment_lines)),
        "loblank": float(blank_lines),
        "loccodeandcomment": float(code_and_comment),
        "uniq_op": n1,
        "uniq_opnd": n2,
        "total_op": N1,
        "total_opnd": N2,
        "branchcount": round(branch_count, 4),
    }

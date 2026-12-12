"""
Deterministic static code metric extractor for C, C++, Java, and JavaScript/TypeScript.
Computes LOC, McCabe complexity (v(g), ev(g), iv(g), branchCount), and Halstead metrics
using a real lexer over comments, strings, numbers, keywords, identifiers, and operators.
"""
import math
import re
from typing import Dict, List, Set, Tuple

COMMON_KEYWORDS = {
    "if", "else", "for", "while", "do", "switch", "case", "default",
    "break", "continue", "return", "try", "catch", "finally", "throw",
    "void", "int", "float", "double", "char", "long", "short", "const",
    "static", "struct", "enum", "class", "new", "sizeof", "typedef",
}

LANGUAGE_KEYWORDS: Dict[str, Set[str]] = {
    "c": COMMON_KEYWORDS | {"auto", "extern", "goto", "register", "signed", "unsigned", "union", "volatile", "include", "define"},
    "cpp": COMMON_KEYWORDS | {
        "auto", "bool", "namespace", "using", "public", "private", "protected", "virtual",
        "override", "template", "typename", "delete", "this", "nullptr", "true", "false",
        "unsigned", "signed", "inline", "constexpr", "explicit", "operator", "include", "define",
    },
    "java": COMMON_KEYWORDS | {
        "abstract", "assert", "boolean", "byte", "extends", "final", "implements", "import",
        "instanceof", "interface", "native", "package", "private", "protected", "public",
        "super", "synchronized", "this", "throws", "transient", "volatile", "true", "false", "null",
    },
    "javascript": COMMON_KEYWORDS | {
        "async", "await", "const", "let", "var", "function", "export", "import", "from",
        "extends", "implements", "instanceof", "typeof", "in", "of", "delete", "this",
        "super", "yield", "true", "false", "null", "undefined", "interface", "type",
    },
}

MULTI_CHAR_OPS = [
    "===", "!==", ">>>", "<<=", ">>=", "...",
    "==", "!=", "<=", ">=", "&&", "||", "++", "--", "->", "::",
    "<<", ">>", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "=>", "??", "?.",
]

SINGLE_CHAR_OPS = set("+-*/%=<>!&|^~?:;,.()[]{}")


def _tokenize_clike(source_code: str, keywords: Set[str]):
    lines = source_code.splitlines()
    total_loc = len(lines)
    blank_lines = sum(1 for ln in lines if not ln.strip())

    code_lines: Set[int] = set()
    comment_lines: Set[int] = set()
    operators: List[str] = []
    operands: List[str] = []
    stream: List[Tuple[str, str, int]] = []  # (kind, value, line)

    i = 0
    n_chars = len(source_code)
    line_no = 1

    while i < n_chars:
        ch = source_code[i]

        if ch == "\n":
            line_no += 1
            i += 1
            continue

        if ch.isspace():
            i += 1
            continue

        # Single-line comment //
        if source_code.startswith("//", i):
            comment_lines.add(line_no)
            nl = source_code.find("\n", i)
            i = n_chars if nl == -1 else nl
            continue

        # Preprocessor directive (#include, #define) in C/C++
        if ch == "#":
            code_lines.add(line_no)
            m = re.match(r"#\s*([A-Za-z_]\w*)", source_code[i:])
            if m:
                operators.append(f"#{m.group(1)}")
                i += m.end()
            else:
                operators.append("#")
                i += 1
            continue

        # Block comment /* ... */
        if source_code.startswith("/*", i):
            start_ln = line_no
            end = source_code.find("*/", i + 2)
            chunk = source_code[i:] if end == -1 else source_code[i : end + 2]
            span_lines = chunk.count("\n")
            for ln in range(start_ln, start_ln + span_lines + 1):
                comment_lines.add(ln)
            line_no += span_lines
            i = n_chars if end == -1 else end + 2
            continue

        # String or char literal
        if ch in ('"', "'", "`"):
            quote = ch
            j = i + 1
            start_ln = line_no
            while j < n_chars:
                c2 = source_code[j]
                if c2 == "\\":
                    j += 2
                    continue
                if c2 == "\n":
                    line_no += 1
                if c2 == quote:
                    j += 1
                    break
                j += 1
            lit = source_code[i:j]
            for ln in range(start_ln, line_no + 1):
                code_lines.add(ln)
            operands.append(lit)
            stream.append(("OPERAND", lit, start_ln))
            i = j
            continue

        # Number literal
        num_match = re.match(r"(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)[uUlLfFdD]*", source_code[i:])
        if num_match:
            val = num_match.group(0)
            code_lines.add(line_no)
            operands.append(val)
            stream.append(("OPERAND", val, line_no))
            i += len(val)
            continue

        # Identifier or keyword
        id_match = re.match(r"[A-Za-z_$][A-Za-z0-9_$]*", source_code[i:])
        if id_match:
            word = id_match.group(0)
            code_lines.add(line_no)
            if word in keywords:
                operators.append(word)
                stream.append(("KEYWORD", word, line_no))
            else:
                operands.append(word)
                stream.append(("IDENT", word, line_no))
            i += len(word)
            continue

        # Multi-char operators
        matched_multi = None
        for op in MULTI_CHAR_OPS:
            if source_code.startswith(op, i):
                matched_multi = op
                break
        if matched_multi:
            code_lines.add(line_no)
            operators.append(matched_multi)
            stream.append(("OP", matched_multi, line_no))
            i += len(matched_multi)
            continue

        # Single-char operators
        code_lines.add(line_no)
        if ch in SINGLE_CHAR_OPS:
            operators.append(ch)
            stream.append(("OP", ch, line_no))
        else:
            operators.append(ch)
            stream.append(("OP", ch, line_no))
        i += 1

    return total_loc, len(code_lines), len(comment_lines), blank_lines, len(code_lines & comment_lines), operators, operands, stream


def _compute_mccabe(stream: List[Tuple[str, str, int]]) -> Tuple[float, float, float, float]:
    decisions = 0
    unstructured = 0
    design_decisions = 0
    brace_depth = 0

    idx = 0
    total = len(stream)
    while idx < total:
        kind, val, _ = stream[idx]
        if val == "{":
            brace_depth += 1
        elif val == "}":
            brace_depth = max(0, brace_depth - 1)

        if kind == "KEYWORD" and val in ("if", "for", "while", "catch"):
            decisions += 1
            # Inspect header inside (...) for calls and boolean operators
            if idx + 1 < total and stream[idx + 1][1] == "(":
                paren_depth = 0
                j = idx + 1
                has_call = False
                while j < total:
                    tk_kind, tk_val, _ = stream[j]
                    if tk_val == "(":
                        paren_depth += 1
                    elif tk_val == ")":
                        paren_depth -= 1
                        if paren_depth == 0:
                            break
                    elif tk_val in ("&&", "||"):
                        decisions += 1
                    elif tk_kind == "IDENT" and j + 1 < total and stream[j + 1][1] == "(":
                        has_call = True
                    j += 1
                if has_call:
                    design_decisions += 1
                idx = j

        elif kind == "KEYWORD" and val == "case":
            decisions += 1
        elif kind == "OP" and val == "?":
            decisions += 1
        elif kind == "OP" and val in ("&&", "||"):
            decisions += 1
        elif kind == "KEYWORD" and val in ("break", "continue", "goto", "throw"):
            unstructured += 1
        elif kind == "KEYWORD" and val == "return" and brace_depth >= 2:
            unstructured += 1

        idx += 1

    vg = float(1 + decisions)
    evg = float(min(vg, 1 + unstructured))
    ivg = float(min(vg, 1 + design_decisions))
    branch_count = float(2 * vg - 1)
    return vg, evg, ivg, branch_count


def extract_clike_metrics(source_code: str, language: str) -> Dict[str, float]:
    lang = language.lower().strip()
    if lang not in LANGUAGE_KEYWORDS:
        raise ValueError(f"Unsupported C-like language '{language}'.")
    if not source_code or not source_code.strip():
        raise ValueError(f"Uploaded {language.upper()} source file is empty.")

    total_loc, pure_code, comment_cnt, blank_cnt, code_and_comment, operators, operands, stream = _tokenize_clike(
        source_code, LANGUAGE_KEYWORDS[lang]
    )
    if not operators and not operands:
        raise ValueError("Source file contains no parseable tokens.")

    vg, evg, ivg, branch_count = _compute_mccabe(stream)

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
        "locode": float(pure_code),
        "locomment": float(comment_cnt),
        "loblank": float(blank_cnt),
        "loccodeandcomment": float(code_and_comment),
        "uniq_op": n1,
        "uniq_opnd": n2,
        "total_op": N1,
        "total_opnd": N2,
        "branchcount": round(branch_count, 4),
    }

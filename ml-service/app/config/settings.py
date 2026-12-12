import os
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ARTIFACTS_DIR = os.path.abspath(os.getenv("ARTIFACTS_DIR", os.path.join(BASE_DIR, "artifacts")))
MODELS_DIR = os.path.join(ARTIFACTS_DIR, "models")
RESULTS_DIR = os.path.join(ARTIFACTS_DIR, "results")
DATA_DIR = os.path.abspath(os.getenv("DATA_DIR", os.path.join(BASE_DIR, "data")))
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5000,http://localhost:5173").split(",") if o.strip()]

SUPPORTED_SOURCE_LANGUAGES = [
    {
        "id": "python",
        "name": "Python (.py)",
        "extensions": [".py"],
        "supported": True,
        "extractor": "Deterministic AST + Tokenizer Static Analyzer (LOC, McCabe, Halstead)",
    },
    {
        "id": "c",
        "name": "C (.c, .h)",
        "extensions": [".c", ".h"],
        "supported": True,
        "extractor": "Deterministic C Lexer + Control-Flow & Halstead Analyzer",
    },
    {
        "id": "cpp",
        "name": "C++ (.cpp, .cc, .hpp)",
        "extensions": [".cpp", ".cc", ".cxx", ".hpp"],
        "supported": True,
        "extractor": "Deterministic C++ Lexer + Control-Flow & Halstead Analyzer",
    },
    {
        "id": "java",
        "name": "Java (.java)",
        "extensions": [".java"],
        "supported": True,
        "extractor": "Deterministic Java Lexer + Control-Flow & Halstead Analyzer",
    },
    {
        "id": "javascript",
        "name": "JavaScript / TypeScript (.js, .ts)",
        "extensions": [".js", ".jsx", ".ts", ".tsx"],
        "supported": True,
        "extractor": "Deterministic JS/TS Lexer + Control-Flow & Halstead Analyzer",
    },
]

METRIC_METADATA = {
    "loc": {"label": "Lines of Code (LOC)", "group": "Size", "description": "Total physical lines of code in the module."},
    "v_g": {"label": "Cyclomatic Complexity v(g)", "group": "Complexity", "description": "McCabe cyclomatic complexity (independent execution paths)."},
    "ev_g": {"label": "Essential Complexity ev(g)", "group": "Complexity", "description": "McCabe essential complexity (unstructured control-flow branches)."},
    "iv_g": {"label": "Design Complexity iv(g)", "group": "Complexity", "description": "McCabe design complexity (decision points coupled with calls)."},
    "n": {"label": "Halstead Length (N)", "group": "Halstead", "description": "Total count of operators and operands (N1 + N2)."},
    "v": {"label": "Halstead Volume (V)", "group": "Halstead", "description": "Program volume in bits: N * log2(n1 + n2)."},
    "l": {"label": "Halstead Program Level (L)", "group": "Halstead", "description": "Ratio of minimal potential volume to actual volume (1 / D)."},
    "d": {"label": "Halstead Difficulty (D)", "group": "Halstead", "description": "Difficulty to write or understand the module."},
    "i": {"label": "Halstead Intelligence (I)", "group": "Halstead", "description": "Halstead intelligence content (L * V)."},
    "e": {"label": "Halstead Effort (E)", "group": "Halstead", "description": "Mental effort required to implement or understand (D * V)."},
    "b": {"label": "Halstead Effort Estimate B", "group": "Halstead", "description": "Halstead delivered-bug proxy (V / 3000)."},
    "t": {"label": "Halstead Time Estimator (T)", "group": "Halstead", "description": "Estimated programming time in seconds (E / 18)."},
    "locode": {"label": "Executable LOC", "group": "Size", "description": "Lines containing executable source statements."},
    "locomment": {"label": "Comment Lines", "group": "Documentation", "description": "Lines containing comments."},
    "loblank": {"label": "Blank Lines", "group": "Formatting", "description": "Empty or whitespace-only lines."},
    "loccodeandcomment": {"label": "Code & Comment Lines", "group": "Documentation", "description": "Lines containing both executable code and inline comments."},
    "locodeandcomment": {"label": "Code & Comment Lines", "group": "Documentation", "description": "Lines containing both executable code and inline comments (KC2 alias)."},
    "uniq_op": {"label": "Unique Operators (n1)", "group": "Halstead", "description": "Number of distinct operators in the module."},
    "uniq_opnd": {"label": "Unique Operands (n2)", "group": "Halstead", "description": "Number of distinct operands (variables, constants)."},
    "total_op": {"label": "Total Operators (N1)", "group": "Halstead", "description": "Total operator occurrences."},
    "total_opnd": {"label": "Total Operands (N2)", "group": "Halstead", "description": "Total operand occurrences."},
    "branchcount": {"label": "Branch Count", "group": "Complexity", "description": "Total control-flow branches in the module."},
}

DEFAULT_RISK_BANDS = [
    {"name": "Low", "maxRisk": 0.30, "color": "emerald"},
    {"name": "Moderate", "maxRisk": 0.60, "color": "amber"},
    {"name": "High", "maxRisk": 1.01, "color": "rose"},
]

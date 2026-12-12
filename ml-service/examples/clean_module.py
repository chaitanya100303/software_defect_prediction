"""Clean single-purpose utility module with low complexity."""


def format_module_label(name, version=1):
    """Return a normalized display label for a module."""
    clean_name = name.strip().lower()
    return f"{clean_name}-v{version}"

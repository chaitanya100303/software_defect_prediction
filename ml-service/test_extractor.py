"""Quick smoke test for deterministic Python static metric extraction."""
from app.extraction.python_metrics import extract_python_metrics

SAMPLE_CODE = '''
def process_items(items, threshold=10):
    """Process items with branching and loops."""
    total = 0
    for item in items:
        if item is None:
            continue
        if item > threshold and item % 2 == 0:
            total += item * 2
        else:
            total += 1
    return total
'''

if __name__ == "__main__":
    m = extract_python_metrics(SAMPLE_CODE)
    print("Extracted metrics count:", len(m))
    for k, v in m.items():
        print(f"  {k}: {v}")

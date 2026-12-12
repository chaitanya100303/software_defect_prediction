"""
Sample Python module for testing DefectLens static metric extraction.
"""


def evaluate_release_gate(modules, max_risk=0.45, strict_mode=True):
    flagged = []
    skipped = 0

    for idx, mod in enumerate(modules):
        if mod is None or mod.get("loc", 0) <= 0:
            skipped += 1
            continue

        risk = mod.get("calibrated_risk", 0.0)
        complexity = mod.get("v_g", 1)

        if strict_mode and (risk >= max_risk or complexity > 15):
            flagged.append((idx, mod.get("name", "unknown"), risk))
        elif not strict_mode and risk >= max_risk and complexity > 10:
            flagged.append((idx, mod.get("name", "unknown"), risk))
        else:
            if mod.get("force_review", False):
                flagged.append((idx, mod.get("name", "unknown"), risk))

    return {
        "flagged_count": len(flagged),
        "skipped_count": skipped,
        "flagged_modules": sorted(flagged, key=lambda item: item[2], reverse=True),
    }

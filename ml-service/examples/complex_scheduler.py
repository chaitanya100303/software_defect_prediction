"""
Higher-complexity sample Python module for testing DefectLens (.py upload).
Contains nested branching, loops, exception handling, and multiple decision paths.
"""


def schedule_inspection_batches(modules, budget_loc=500, min_risk=0.25, allow_partial=False):
    if not modules or budget_loc <= 0:
        return {"selected": [], "deferred": [], "used_loc": 0, "status": "empty"}

    scored = []
    errors = 0

    for idx, mod in enumerate(modules):
        try:
            loc = int(mod.get("loc", 0))
            risk = float(mod.get("calibrated_risk", 0.0))
            complexity = float(mod.get("v_g", 1.0))
            essential = float(mod.get("ev_g", 1.0))
        except (TypeError, ValueError):
            errors += 1
            continue

        if loc <= 0 or risk < 0.0:
            errors += 1
            continue

        density = (risk / loc) * (1.0 + 0.05 * max(0.0, complexity - 5.0))
        if risk >= min_risk or complexity >= 12 or essential >= 4:
            scored.append((density, risk, loc, idx, mod.get("name", f"mod_{idx}")))

    scored.sort(key=lambda x: (-x[0], -x[1], x[2]))

    selected = []
    deferred = []
    used_loc = 0

    for density, risk, loc, idx, name in scored:
        if used_loc + loc <= budget_loc:
            selected.append({"name": name, "loc": loc, "risk": risk, "density": round(density, 6)})
            used_loc += loc
        elif allow_partial and not selected and loc > budget_loc:
            selected.append({"name": name, "loc": loc, "risk": risk, "density": round(density, 6), "oversized": True})
            used_loc += loc
            break
        else:
            deferred.append({"name": name, "loc": loc, "risk": risk})

    return {
        "selected": selected,
        "deferred": deferred,
        "used_loc": used_loc,
        "skipped_errors": errors,
        "status": "ok" if selected else "budget_exhausted",
    }

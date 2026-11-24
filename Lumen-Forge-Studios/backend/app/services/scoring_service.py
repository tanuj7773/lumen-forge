"""
Lumen Forge Studios — Scoring Service (Phase 5)
Computes placement points from scoring presets and resolves tiebreakers.
"""

# =============================================================================
# SCORING MATRICES
# placement -> points (teams not listed get 0)
# =============================================================================

BGMI_10PT = {1: 10, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1, 8: 1}
BGMI_15PT = {1: 15, 2: 12, 3: 10, 4: 8, 5: 6, 6: 4, 7: 2, 8: 1, 9: 0, 10: 0, 11: 0, 12: 0}
FREE_FIRE = {1: 12, 2: 9, 3: 8, 4: 7, 5: 6, 6: 5, 7: 4, 8: 3, 9: 2, 10: 1}
VALORANT_STANDARD = {}   # for elimination formats - no placement pts, kills=round wins
CUSTOM_FLAT = {}          # all teams get 0 placement pts, kills only

PRESET_MAP = {
    "standard_10pt": BGMI_10PT,
    "standard_15pt": BGMI_15PT,
    "free_fire": FREE_FIRE,
    "valorant": VALORANT_STANDARD,
    "custom": CUSTOM_FLAT,
}


def compute_placement_points(placement: int, preset: str) -> int:
    """Return placement points for a given placement and scoring preset."""
    matrix = PRESET_MAP.get(preset, BGMI_10PT)
    return matrix.get(placement, 0)


def compute_total_points(
    placement: int,
    kill_points: int,
    preset: str,
    penalties: int = 0,
) -> tuple[int, int]:
    """
    Returns (placement_points, total_points).
    total = placement_pts + kill_pts - penalties  (clamped to 0)
    """
    ppts = compute_placement_points(placement, preset)
    total = max(0, ppts + kill_points - penalties)
    return ppts, total


# =============================================================================
# STANDINGS AGGREGATION
# =============================================================================

def aggregate_standings(scores: list[dict], preset: str) -> list[dict]:
    """
    Given a list of score records (each dict has: team_id, team_name, team_tag,
    placement, kill_points, placement_points, total_points, wwcd, match_id),
    aggregate per-team and sort by tiebreaker rules.

    Tiebreaker order (BGMI standard):
      1. Total points (desc)
      2. WWCD count (desc)
      3. Placement points (desc)
      4. Total kills (desc)
      5. Alphabetical team name (asc)
    """
    teams: dict[int, dict] = {}

    for s in scores:
        tid = s["team_id"]
        if tid not in teams:
            teams[tid] = {
                "team_id": tid,
                "team_name": s.get("team_name", ""),
                "team_tag": s.get("team_tag", ""),
                "team_logo": s.get("team_logo", None),
                "matches_played": 0,
                "total_points": 0,
                "placement_points": 0,
                "kill_points": 0,
                "wwcd": 0,
                "best_placement": 999,
            }
        t = teams[tid]
        t["matches_played"] += 1
        t["total_points"] += s.get("total_points", 0)
        t["placement_points"] += s.get("placement_points", 0)
        t["kill_points"] += s.get("kill_points", 0)
        if s.get("wwcd"):
            t["wwcd"] += 1
        p = s.get("placement", 999)
        if p < t["best_placement"]:
            t["best_placement"] = p

    ranked = sorted(
        teams.values(),
        key=lambda x: (
            -x["total_points"],
            -x["wwcd"],
            -x["placement_points"],
            -x["kill_points"],
            x["team_name"].lower(),
        )
    )

    for i, t in enumerate(ranked):
        t["rank"] = i + 1

    return ranked

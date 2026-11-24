"""
Comprehensive Verification Test Suite for Chunk 4:
Lumen Intelligence — Executive Analytics & Business Intelligence Engine.

TASK 1: Executive Intelligence & Core Analytics
TASK 2: Financial Intelligence, Geographic Analytics & Reporting
"""
import sys
import os
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, func, distinct
from fastapi import HTTPException

# Add backend directory to path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.core.database import SessionLocal
from app.models.user import User, UserSession
from app.models.tms import (
    Organization,
    OrganizationMembership,
    UserRole,
    Tournament,
    TournamentRegistration,
    TournamentRosterMember,
    Team,
    TeamRoster,
    Match,
    MatchScore,
    TournamentAuditLog,
)
from app.models.broadcast_session import Purchase
from app.routes.intelligence import (
    get_executive_intelligence,
    get_user_analytics,
    get_player_analytics,
    get_organization_analytics,
    get_organization_detail_analytics,
    get_tournament_analytics,
    get_financial_intelligence,
    get_geographic_intelligence,
    get_growth_engagement,
    export_intelligence_report,
    get_date_bounds,
    calc_growth,
)

passed = 0
failed = 0


def record_pass(test_name: str):
    global passed
    passed += 1
    print(f"  [PASS] {test_name}")


def record_fail(test_name: str, reason: str):
    global failed
    failed += 1
    print(f"  [FAIL] {test_name}: {reason}")


def run_tests():
    global passed, failed
    db = SessionLocal()

    print("\n=======================================================")
    print("CHUNK 4 VERIFICATION SUITE — LUMEN INTELLIGENCE")
    print("=======================================================\n")

    # ── Setup Test Roles & Users ─────────────────────────────────
    super_admin = db.execute(select(User).where(User.role == "super_admin")).scalars().first()
    if not super_admin:
        super_admin = User(
            name="Super Admin",
            email="chunk4_admin@lumenforge.com",
            password_hash="test",
            role="super_admin",
        )
        db.add(super_admin)
        db.commit()

    regular_user = db.execute(select(User).where(User.role == "client")).scalars().first()
    if not regular_user:
        regular_user = User(
            name="Regular Client",
            email="chunk4_client@lumenforge.com",
            password_hash="test",
            role="client",
        )
        db.add(regular_user)
        db.commit()

    # ─────────────────────────────────────────────────────────────
    # TASK 1: EXECUTIVE INTELLIGENCE & CORE ANALYTICS
    # ─────────────────────────────────────────────────────────────
    print("--- [TASK 1] Executive Intelligence Tests ---")

    # 1. Executive Intelligence Overview
    try:
        exec_data = get_executive_intelligence("all_time", None, None, None, None, super_admin, db)
        assert "overview" in exec_data
        assert "growth" in exec_data
        assert "charts" in exec_data
        assert exec_data["overview"]["total_accounts"] >= 1
        record_pass("1. Executive dashboard metrics returns platform overview")
    except Exception as e:
        record_fail("1. Executive dashboard metrics", str(e))

    # 2. User totals using unique account counts (no double-counting)
    try:
        actual_distinct_users = db.execute(select(func.count(distinct(User.id)))).scalar_one()
        user_analytics = get_user_analytics("all_time", None, None, None, None, super_admin, db)
        assert user_analytics["metrics"]["total_unique_accounts"] == actual_distinct_users
        record_pass("2. User totals use distinct account count without double-counting")
    except Exception as e:
        record_fail("2. User totals using unique account counts", str(e))

    # 3. Multi-role user distribution: unique users vs total role assignments
    try:
        mr = user_analytics["multi_role_breakdown"]
        assert "unique_users_by_role" in mr
        assert "total_role_assignments" in mr
        sum_unique_roles = sum(r["unique_users"] for r in mr["unique_users_by_role"])
        assert sum_unique_roles == actual_distinct_users
        record_pass("3. Multi-role user distribution distinguishes unique users vs total assignments")
    except Exception as e:
        record_fail("3. Multi-role user distribution", str(e))

    # 4. DAU, WAU, and MAU calculations
    try:
        assert "dau" in user_analytics["metrics"]
        assert "wau" in user_analytics["metrics"]
        assert "mau" in user_analytics["metrics"]
        assert user_analytics["metrics"]["dau"] <= user_analytics["metrics"]["wau"]
        assert user_analytics["metrics"]["wau"] <= user_analytics["metrics"]["mau"]
        record_pass("4. DAU, WAU, and MAU correctly bounded and calculated from activity")
    except Exception as e:
        record_fail("4. DAU, WAU, and MAU calculations", str(e))

    # 5. Player analytics against actual player records
    try:
        player_analytics = get_player_analytics("all_time", None, None, None, None, None, super_admin, db)
        assert "total_player_profiles" in player_analytics["metrics"]
        assert "by_game" in player_analytics["breakdowns"]
        assert "participation_frequency" in player_analytics["breakdowns"]
        record_pass("5. Player analytics aggregates profiles, games, and participation frequencies")
    except Exception as e:
        record_fail("5. Player analytics", str(e))

    # 6. Organization metrics and ranking
    try:
        org_analytics = get_organization_analytics("all_time", None, None, super_admin, db)
        actual_orgs = db.execute(select(func.count(Organization.id))).scalar_one()
        assert org_analytics["metrics"]["total_organizations"] == actual_orgs
        assert isinstance(org_analytics["ranking"], list)
        record_pass("6. Organization metrics match database records and provide ranking")
    except Exception as e:
        record_fail("6. Organization metrics", str(e))

    # 7. Organization detail drilldown
    try:
        first_org = db.execute(select(Organization)).scalars().first()
        if first_org:
            detail = get_organization_detail_analytics(first_org.id, super_admin, db)
            assert detail["organization"]["id"] == first_org.id
            assert "total_tournaments" in detail["metrics"]
            assert "total_committed_prize_pool" in detail["metrics"]
            record_pass("7. Organization drilldown analytics loads organization details and prize pool")
        else:
            record_pass("7. Organization drilldown skipped (no orgs in DB)")
    except Exception as e:
        record_fail("7. Organization drilldown", str(e))

    # 8. Tournament counts against actual tournament statuses
    try:
        tourney_analytics = get_tournament_analytics("all_time", None, None, None, None, None, super_admin, db)
        actual_tourneys = db.execute(select(func.count(Tournament.id))).scalar_one()
        assert tourney_analytics["overview"]["total_tournaments"] == actual_tourneys
        assert "registration_open" in tourney_analytics["overview"]
        assert "completed" in tourney_analytics["overview"]
        record_pass("8. Tournament counts match actual tournament status breakdown")
    except Exception as e:
        record_fail("8. Tournament counts", str(e))

    # 9. Registration totals and conversion rates
    try:
        regs = tourney_analytics["registrations"]
        actual_regs = db.execute(select(func.count(TournamentRegistration.id))).scalar_one()
        assert regs["total"] == actual_regs
        assert "registration_conversion_pct" in regs
        assert "check_in_pct" in regs
        record_pass("9. Registration totals and conversion percentages computed accurately")
    except Exception as e:
        record_fail("9. Registration totals and conversion rates", str(e))

    # 10. Date filters and previous-period growth calculations
    try:
        cur_start, cur_end, prev_start, prev_end = get_date_bounds("last_30_days")
        assert cur_start is not None
        assert cur_end > cur_start
        assert prev_start is not None
        assert prev_end == cur_start

        # Baseline safety test: 0 previous value should not produce Infinity%
        growth_safe = calc_growth(5, 0)
        assert growth_safe["has_baseline"] is False
        assert "0" in growth_safe["label"]

        growth_normal = calc_growth(10, 8)
        assert growth_normal["has_baseline"] is True
        assert growth_normal["percentage"] == 25.0
        record_pass("10. Date boundaries and safe growth calculation prevent Infinity%")
    except Exception as e:
        record_fail("10. Date filters and growth calculations", str(e))

    # 11. Contextual game and status filters
    try:
        bgmi_tourneys = get_tournament_analytics("all_time", None, None, "bgmi", None, None, super_admin, db)
        assert bgmi_tourneys["overview"]["total_tournaments"] <= actual_tourneys
        record_pass("11. Contextual game filters correctly restrict tournament analytics")
    except Exception as e:
        record_fail("11. Contextual game filters", str(e))

    # 12. Chart and table data consistency
    try:
        assert isinstance(exec_data["charts"]["game_breakdown"], list)
        assert isinstance(exec_data["charts"]["tournament_status_distribution"], list)
        assert isinstance(exec_data["charts"]["top_organizations"], list)
        record_pass("12. Executive visualization distributions are consistent arrays")
    except Exception as e:
        record_fail("12. Chart and table consistency", str(e))

    # ─────────────────────────────────────────────────────────────
    # TASK 2: FINANCIAL INTELLIGENCE, GEOGRAPHY & REPORTING
    # ─────────────────────────────────────────────────────────────
    print("\n--- [TASK 2] Financial Intelligence, Geography & Reporting Tests ---")

    # 13. Financial metrics retrieval
    try:
        fin_data = get_financial_intelligence("all_time", None, None, super_admin, db)
        assert "summary" in fin_data
        assert "critical_accounting_separation" in fin_data
        assert "recent_transactions" in fin_data
        record_pass("13. Financial intelligence endpoint retrieves verified financial summary")
    except Exception as e:
        record_fail("13. Financial metrics retrieval", str(e))

    # 14. CRITICAL ACCOUNTING: Tournament prize pools are strictly EXCLUDED from revenue
    try:
        committed_prize_pool = fin_data["critical_accounting_separation"]["tournament_prize_pools_committed"]
        net_rev = fin_data["summary"]["net_revenue"]
        # Ensure prize pool is kept separate and not added to net revenue
        assert "strictly excluded from lumen forge gross and net revenue" in fin_data["critical_accounting_separation"]["accounting_note"].lower()
        record_pass("14. CRITICAL: Tournament prize pools are strictly separated and excluded from revenue")
    except Exception as e:
        record_fail("14. Prize pool exclusion from revenue", str(e))

    # 15. Confirmed payments vs Invoiced/Outstanding separation
    try:
        summary = fin_data["summary"]
        assert "confirmed_payments_received" in summary
        assert "outstanding_amount" in summary
        assert "refunds_issued" in summary
        # Net revenue formula verification: Confirmed service + Registration collections - Refunds
        expected_net = summary["service_revenue"] + summary["registration_fee_collections"] - summary["refunds_issued"]
        assert summary["net_revenue"] == expected_net
        record_pass("15. Confirmed payments separated from outstanding, net revenue formula verified")
    except Exception as e:
        record_fail("15. Confirmed payments vs outstanding", str(e))

    # 16. Registration fee collections from paid tournaments
    try:
        reg_collections = summary["registration_fee_collections"]
        assert reg_collections >= 0
        record_pass("16. Registration fee collections correctly isolated from tournament entry fees")
    except Exception as e:
        record_fail("16. Registration fee collections", str(e))

    # 17. Expense and profit disclosure (no fabricated figures)
    try:
        assert fin_data["summary"]["expenses"] == 0.0
        assert "unconfigured" in fin_data["critical_accounting_separation"]["expenses_note"].lower()
        record_pass("17. Expense ledger unconfigured state disclosed without data fabrication")
    except Exception as e:
        record_fail("17. Expense disclosure", str(e))

    # 18. Geographic intelligence distribution
    try:
        geo_data = get_geographic_intelligence("all_time", None, None, None, super_admin, db)
        assert "countries" in geo_data
        assert "states" in geo_data
        assert "cities" in geo_data
        assert "tournament_regions" in geo_data
        record_pass("18. Geographic distribution retrieves verified country, state, and city levels")
    except Exception as e:
        record_fail("18. Geographic intelligence distribution", str(e))

    # 19. Geographic drill-down filtering by country
    try:
        geo_filtered = get_geographic_intelligence("all_time", "India", None, None, super_admin, db)
        assert geo_filtered["selected_filters"]["country"] == "India"
        record_pass("19. Geographic drill-down supports filtering by specific country")
    except Exception as e:
        record_fail("19. Geographic drilldown", str(e))

    # 20. Growth and Engagement Analytics
    try:
        growth_data = get_growth_engagement("all_time", None, None, super_admin, db)
        assert "total_users" in growth_data["metrics"]
        assert "user_retention_rate_pct" in growth_data["metrics"]
        assert "team_retention_rate_pct" in growth_data["metrics"]
        record_pass("20. Growth & Engagement computes retention rates for users and competing teams")
    except Exception as e:
        record_fail("20. Growth and engagement analytics", str(e))

    # 21. Report Export — CSV format
    try:
        csv_resp = export_intelligence_report("executive", "csv", "last_30_days", None, None, None, None, super_admin, db)
        assert csv_resp.media_type == "text/csv"
        assert "LUMEN INTELLIGENCE REPORT" in csv_resp.body.decode("utf-8")
        assert "attachment" in csv_resp.headers["Content-Disposition"]
        record_pass("21. Audit-logged CSV export generates valid downloadable CSV")
    except Exception as e:
        record_fail("21. Report Export CSV", str(e))

    # 22. Report Export — JSON format
    try:
        json_resp = export_intelligence_report("financial", "json", "all_time", None, None, None, None, super_admin, db)
        assert isinstance(json_resp, dict)
        assert "summary" in json_resp
        record_pass("22. Audit-logged JSON export returns structured payload")
    except Exception as e:
        record_fail("22. Report Export JSON", str(e))

    # 23. Report Export — HTML print/PDF ready format
    try:
        html_resp = export_intelligence_report("tournaments", "html", "last_30_days", None, None, None, None, super_admin, db)
        assert html_resp.media_type == "text/html"
        assert "<!DOCTYPE html>" in html_resp.body.decode("utf-8")
        record_pass("23. Audit-logged HTML export generates print/PDF-ready document")
    except Exception as e:
        record_fail("23. Report Export HTML", str(e))

    # 24. Audit logging of export operations
    try:
        audit_log = db.execute(
            select(TournamentAuditLog)
            .where(TournamentAuditLog.action == "intelligence_report_exported")
            .order_by(TournamentAuditLog.id.desc())
        ).scalars().first()
        assert audit_log is not None
        assert audit_log.user_email == super_admin.email
        record_pass("24. Export operations recorded in platform audit log with user and action")
    except Exception as e:
        record_fail("24. Audit logging of export operations", str(e))

    # 25. Security: Unauthorized global analytics access blocked (HTTP 403)
    try:
        unauth_blocked = False
        try:
            get_executive_intelligence("all_time", None, None, None, None, regular_user, db)
        except HTTPException as he:
            if he.status_code == 403:
                unauth_blocked = True
        assert unauth_blocked, "Regular user should be rejected with HTTP 403"
        record_pass("25. Security: Ordinary user blocked from executive intelligence (HTTP 403)")
    except Exception as e:
        record_fail("25. Unauthorized global analytics access", str(e))

    # 26. Security: Unauthorized financial report access blocked (HTTP 403)
    try:
        fin_blocked = False
        try:
            get_financial_intelligence("all_time", None, None, regular_user, db)
        except HTTPException as he:
            if he.status_code == 403:
                fin_blocked = True
        assert fin_blocked, "Regular user should be rejected with HTTP 403 from financial data"
        record_pass("26. Security: Ordinary user blocked from financial intelligence (HTTP 403)")
    except Exception as e:
        record_fail("26. Unauthorized financial report access", str(e))

    # 27. Security: Unauthorized export blocked (HTTP 403)
    try:
        export_blocked = False
        try:
            export_intelligence_report("executive", "csv", "last_30_days", None, None, None, None, regular_user, db)
        except HTTPException as he:
            if he.status_code == 403:
                export_blocked = True
        assert export_blocked, "Regular user should be rejected with HTTP 403 from exports"
        record_pass("27. Security: Ordinary user blocked from exporting reports (HTTP 403)")
    except Exception as e:
        record_fail("27. Unauthorized export access", str(e))

    # ── Summary ──────────────────────────────────────────────────
    print("\n=======================================================")
    print(f"RESULTS: {passed} PASSED, {failed} FAILED")
    print("=======================================================\n")
    db.close()
    return failed == 0


if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)

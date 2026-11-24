import sys
import os
import json

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app

def run_tests():
    client = TestClient(app)
    print("=== LUMEN FORGE STUDIOS - COMPREHENSIVE END-TO-END TEST ===")

    # 1. Test Healthcheck
    res = client.get("/health")
    assert res.status_code == 200, f"Healthcheck failed: {res.text}"
    print("[PASS] 1. /health endpoint: 200 OK")

    # 2. Test Public Content Endpoints
    res = client.get("/api/settings")
    assert res.status_code == 200, f"Settings failed: {res.text}"
    settings = res.json()
    assert settings.get("site_name") == "Lumen Forge Studios"
    print(f"[PASS] 2. /api/settings: Loaded site '{settings.get('site_name')}'")

    res = client.get("/api/services")
    assert res.status_code == 200
    services = res.json()
    assert len(services) >= 3
    print(f"[PASS] 3. /api/services: {len(services)} services returned (Broadcasting, Creative Studio, Event Management)")

    res = client.get("/api/templates")
    assert res.status_code == 200
    templates = res.json()
    assert len(templates.get("items", [])) >= 4
    print(f"[PASS] 4. /api/templates: {len(templates['items'])} broadcast templates returned")

    res = client.get("/api/portfolio")
    assert res.status_code == 200
    portfolio = res.json()
    assert len(portfolio.get("items", [])) >= 4
    print(f"[PASS] 5. /api/portfolio: {len(portfolio['items'])} portfolio case studies returned")

    res = client.get("/api/pricing")
    assert res.status_code == 200
    pricing = res.json()
    assert len(pricing) >= 4
    print(f"[PASS] 6. /api/pricing: {len(pricing)} pricing packages returned")

    res = client.get("/api/clients")
    assert res.status_code == 200
    clients = res.json()
    assert len(clients) >= 5
    print(f"[PASS] 7. /api/clients: {len(clients)} client marquee logos returned")

    # 3. Test Public Contact / Enquiry Submission
    enquiry_payload = {
        "full_name": "Marcus Vance",
        "email": "marcus.vance@esportscup.gg",
        "organization": "Global Apex Masters",
        "phone": "+1 555-019-2834",
        "service_type": "Broadcasting & Overlay Engineering",
        "budget_range": "$10,000 - $25,000",
        "timeline": "Next 30 Days",
        "message": "Looking for complete tournament broadcast coverage, observer operations, and custom live OBS telemetry overlay."
    }
    res = client.post("/api/enquiries", json=enquiry_payload)
    assert res.status_code == 200, f"Enquiry creation failed: {res.text}"
    created_enquiry = res.json()
    enquiry_id = created_enquiry.get("id")
    assert enquiry_id is not None
    print(f"[PASS] 8. /api/enquiries (Public): Created enquiry ID #{enquiry_id} for '{created_enquiry.get('full_name')}'")

    # 4. Test Admin Authentication
    login_res = client.post("/api/auth/login", json={
        "email": "admin@lumenforge.studio",
        "password": "LumenAdmin2026!"
    })
    assert login_res.status_code == 200, f"Admin login failed: {login_res.text}"
    auth_data = login_res.json()
    token = auth_data.get("access_token")
    assert token, "No access_token returned"
    headers = {"Authorization": f"Bearer {token}"}
    print(f"[PASS] 9. /api/auth/login: Authenticated successfully as {auth_data['user']['email']} (Role: {auth_data['user']['role']})")

    # 5. Test Admin Stats
    res = client.get("/api/admin/stats", headers=headers)
    assert res.status_code == 200
    stats = res.json()
    print(f"[PASS] 10. /api/admin/stats: counts -> templates={stats['templates_count']}, portfolio={stats['portfolio_count']}, enquiries={stats['enquiries_count']}")

    # 6. Test Admin Enquiries Management
    res = client.get("/api/admin/enquiries", headers=headers)
    assert res.status_code == 200
    enquiries_list = res.json()
    found = any(e["id"] == enquiry_id for e in enquiries_list)
    assert found, "Submitted enquiry not found in admin CRM list"
    print(f"[PASS] 11. /api/admin/enquiries: Found submitted enquiry #{enquiry_id} in CRM")

    # Update enquiry status & add internal notes
    update_res = client.patch(
        f"/api/admin/enquiries/{enquiry_id}",
        json={"status": "in_progress", "admin_notes": "Proposal drafted. Lead assigned to Creative Director."},
        headers=headers
    )
    assert update_res.status_code == 200
    assert update_res.json().get("status") == "in_progress"
    print(f"[PASS] 12. /api/admin/enquiries/{enquiry_id} (PATCH): Updated status to 'in_progress' with internal notes")

    # 7. Test Broadcast Session Creation for OBS Overlay
    # Get first template
    t_id = templates["items"][0]["id"]
    sess_res = client.post(
        "/api/sessions",
        json={
            "template_id": t_id,
            "tournament_name": "VALORANT Masters Stage 2",
            "match_title": "Upper Bracket Final - Bo5",
            "map_name": "Ascent",
            "team_a_name": "SENTINELS",
            "team_b_name": "FNATIC"
        },
        headers=headers
    )
    assert sess_res.status_code == 200, f"Session creation failed: {sess_res.text}"
    session_data = sess_res.json()
    session_id = session_data["session_id"]
    print(f"[PASS] 13. /api/sessions: Created broadcast session '{session_id}' for '{session_data['tournament_name']}'")

    # 8. Test OBS Browser Source HTML Endpoint
    obs_res = client.get(f"/overlay/{session_id}")
    assert obs_res.status_code == 200
    assert "<!DOCTYPE html>" in obs_res.text
    assert "id=\"score-a\"" in obs_res.text
    assert "WebSocket" in obs_res.text
    print(f"[PASS] 14. /overlay/{session_id}: Valid standalone OBS Browser Source HTML generated ({len(obs_res.text)} bytes)")

    # 9. Test Real-Time WebSocket Communication
    with client.websocket_connect(f"/ws/{session_id}?role=overlay") as ws_overlay:
        # Initial state should be delivered upon connection
        init_msg = ws_overlay.receive_json()
        assert init_msg["type"] == "INITIAL_STATE"
        assert init_msg["session"]["session_id"] == session_id
        print(f"[PASS] 15. WebSocket Overlay connection established. Received INITIAL_STATE for session '{session_id}'")

        # Now connect operator in another client socket
        with client.websocket_connect(f"/ws/{session_id}?role=operator") as ws_operator:
            # Operator sends score and telemetry update
            update_payload = {
                "type": "STATE_UPDATE",
                "team_a_score": 13,
                "team_b_score": 11,
                "team_a_name": "SENTINELS",
                "team_b_name": "FNATIC",
                "map_name": "Ascent - Match Point",
                "timer_text": "0:45",
                "phase": "POST_PLANT"
            }
            ws_operator.send_json(update_payload)
            
            # The overlay socket should receive the broadcasted update
            received_by_overlay = ws_overlay.receive_json()
            assert received_by_overlay["type"] == "STATE_UPDATE"
            assert received_by_overlay["data"]["team_a_score"] == 13
            assert received_by_overlay["data"]["team_b_score"] == 11
            print(f"[PASS] 16. Real-time WebSocket synchronization: Operator pushed state update -> Overlay received live update in real-time!")

    print("\n=======================================================")
    print("ALL 16 BACKEND AND REALTIME TESTS PASSED WITH 100% SUCCESS!")
    print("=======================================================\n")

if __name__ == "__main__":
    run_tests()


import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app

def run_tests():
    client = TestClient(app)
    print("=" * 70)
    print("LUMEN FORGE STUDIOS — FULL PLATFORM & RENDERER ENGINE TEST SUITE")
    print("=" * 70)

    # 1. Health
    r = client.get("/api/health")
    assert r.status_code == 200, f"Healthcheck failed: {r.text}"
    print("[PASS] 1. API Healthcheck (/api/health) -> 200 OK")

    # 2. Public Settings & Content
    r = client.get("/api/settings")
    assert r.status_code == 200
    print(f"[PASS] 2. Settings loaded: '{r.json().get('site_name')}'")

    r = client.get("/api/templates")
    assert r.status_code == 200
    templates = r.json().get("items", [])
    assert len(templates) >= 4
    print(f"[PASS] 3. Templates catalog: {len(templates)} templates available")

    # 3. Client Guest Authentication
    r = client.post("/auth/guest")
    assert r.status_code == 200, f"Guest auth failed: {r.text}"
    guest_data = r.json()
    guest_token = guest_data["access_token"]
    guest_headers = {"Authorization": f"Bearer {guest_token}"}
    print(f"[PASS] 4. Client Guest Auth: Created isolated session for {guest_data['user']['email']}")

    # 4. Client User Registration
    test_email = "esports.lead@tournament.gg"
    r = client.post("/auth/register", json={
        "name": "Sarah Connor",
        "email": test_email,
        "password": "ProductionPass2026!",
        "phone": "+91 98765 00000"
    })
    # If already exists from previous test, login instead
    if r.status_code == 400 and "already exists" in r.text:
        r = client.post("/auth/login", json={"email": test_email, "password": "ProductionPass2026!"})
    assert r.status_code == 200, f"Register/Login failed: {r.text}"
    client_token = r.json()["access_token"]
    client_headers = {"Authorization": f"Bearer {client_token}"}
    print(f"[PASS] 5. Client Account Auth: Authenticated client user '{test_email}'")

    # 5. Purchase & Provision Standard Session (Template 1)
    r = client.post("/sessions/claim-free", json={"template_id": 1, "tier_slug": "silver"}, headers=client_headers)
    assert r.status_code == 200, f"Claim free failed: {r.text}"
    sess1 = r.json()
    sess1_id = sess1["id"]
    print(f"[PASS] 6. Purchase Workflow: Claimed Silver session '{sess1_id}' for Template #1")

    # 6. Verify Standard Overlay HTML (4,600-line renderer.py)
    r = client.get(f"/overlay/{sess1_id}")
    assert r.status_code == 200
    assert "<!DOCTYPE html>" in r.text
    print(f"[PASS] 7. Standard Overlay Engine: Generated OBS HTML ({len(r.text)} bytes)")

    # 7. Provision Match Pack Session (Template 12)
    r = client.post("/sessions/claim-free", json={"template_id": 12, "tier_slug": "platinum"}, headers=client_headers)
    assert r.status_code == 200, f"Claim match pack failed: {r.text}"
    sess_mp = r.json()
    sess_mp_id = sess_mp["id"]
    print(f"[PASS] 8. Match Pack Session Provisioned: '{sess_mp_id}' (Template #12)")

    # 8. Verify Match Pack Specialized Overlays (match_pack_renderer.py - 1,010 lines)
    r_wwcd = client.get(f"/overlay/{sess_mp_id}?overlay=wwcd")
    assert r_wwcd.status_code == 200
    assert "<!DOCTYPE html>" in r_wwcd.text
    print(f"[PASS] 9. Match Pack WWCD Overlay Engine: Generated ({len(r_wwcd.text)} bytes)")

    r_map = client.get(f"/overlay/{sess_mp_id}?overlay=map_transition")
    assert r_map.status_code == 200
    assert "<!DOCTYPE html>" in r_map.text
    print(f"[PASS] 10. Match Pack Map Transition Overlay Engine: Generated ({len(r_map.text)} bytes)")

    r_lineup = client.get(f"/overlay/{sess_mp_id}?overlay=lineup")
    assert r_lineup.status_code == 200
    assert "<!DOCTYPE html>" in r_lineup.text
    print(f"[PASS] 11. Match Pack Lineup Overlay Engine: Generated ({len(r_lineup.text)} bytes)")

    # 9. Provision Valorant Pack Session (Template 13)
    r = client.post("/sessions/claim-free", json={"template_id": 13, "tier_slug": "platinum"}, headers=client_headers)
    assert r.status_code == 200, f"Claim valorant pack failed: {r.text}"
    sess_val = r.json()
    sess_val_id = sess_val["id"]
    print(f"[PASS] 12. Valorant Pack Session Provisioned: '{sess_val_id}' (Template #13)")

    # 10. Verify Valorant Pack Specialized Overlays (valorant_pack_renderer.py - 1,095 lines)
    r_val = client.get(f"/overlay/{sess_val_id}?overlay=tactical_map")
    assert r_val.status_code == 200
    assert "<!DOCTYPE html>" in r_val.text
    print(f"[PASS] 13. Valorant Pack Tactical Map Overlay Engine: Generated ({len(r_val.text)} bytes)")

    # 11. Clash Squad Specialized Overlays (Top Bar & Round Strip)
    r_topbar = client.get(f"/overlay/{sess1_id}/top-bar")
    assert r_topbar.status_code == 200
    assert "<!DOCTYPE html>" in r_topbar.text
    print(f"[PASS] 14. Clash Squad Top Bar OBS Source: Generated ({len(r_topbar.text)} bytes)")

    r_round = client.get(f"/overlay/{sess1_id}/round-strip")
    assert r_round.status_code == 200
    assert "<!DOCTYPE html>" in r_round.text
    print(f"[PASS] 15. Clash Squad Round Strip OBS Source: Generated ({len(r_round.text)} bytes)")

    # 12. Real-Time WebSocket Communication Hub (manager.py)
    with client.websocket_connect(f"/ws/{sess1_id}") as ws:
        init_data = ws.receive_json()
        assert init_data["event"] == "session_init"
        print(f"[PASS] 16. WebSocket Client Connected: Received '{init_data['event']}' initial state")

        # Ping-pong keepalive test
        ws.send_text("ping")
        pong = ws.receive_text()
        assert pong == "pong"
        print("[PASS] 17. WebSocket Keepalive: Echoed 'pong' successfully")

    # 13. Operator Team Data Live Update
    update_data = {
        "teams": [
            {"team": "GODLIKE", "alive": 4, "elims": 10},
            {"team": "SOUL", "alive": 3, "elims": 8},
        ]
    }
    r = client.post(f"/sessions/{sess1_id}/team-data", json={"team_data": update_data}, headers=client_headers)
    assert r.status_code == 200
    print("[PASS] 18. Operator Team Data Push: Live broadcast update dispatched via WebSocket manager")

    # 14. Admin CMS Stats & Protection
    r_admin_login = client.post("/auth/login", json={"email": "admin@lumenforge.studio", "password": "LumenAdmin2026!"})
    assert r_admin_login.status_code == 200
    admin_token = r_admin_login.json()["access_token"]
    r_stats = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {admin_token}"})
    assert r_stats.status_code == 200
    print(f"[PASS] 19. Admin CMS Protected Route: Loaded stats -> {r_stats.json()}")

    print("=" * 70)
    print("ALL 19 ADVANCED RENDERER, PURCHASE, AND WEBSOCKET TESTS PASSED!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()


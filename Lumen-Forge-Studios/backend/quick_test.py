"""Quick endpoint integration test."""
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def check(label, r, expected_status=200):
    status = "PASS" if r.status_code == expected_status else "FAIL"
    print(f"[{status}][{r.status_code}] {label}")
    return r.status_code == expected_status

# Health
check("/api/health", client.get("/api/health"))

# Public content
r = client.get("/api/settings")
check("/api/settings", r)
print(f"       site_name={r.json().get('site_name')}")

r = client.get("/api/services")
check("/api/services", r)
print(f"       {len(r.json())} services")

r = client.get("/api/templates")
check("/api/templates", r)
print(f"       {len(r.json().get('items', []))} templates")

r = client.get("/api/portfolio")
check("/api/portfolio", r)
print(f"       {len(r.json().get('items', []))} portfolio items")

r = client.get("/api/pricing")
check("/api/pricing", r)
print(f"       {len(r.json())} pricing packages")

r = client.get("/api/clients")
check("/api/clients", r)
print(f"       {len(r.json())} client logos")

# Enquiry submission
r = client.post("/api/enquiries", json={
    "full_name": "Marcus Vance",
    "email": "marcus@esports.gg",
    "message": "Interested in broadcast coverage for our tournament."
})
check("/api/enquiries POST", r)
enquiry_id = r.json().get("id")
print(f"       enquiry_id={enquiry_id}")

# Auth
r = client.post("/api/auth/login", json={
    "email": "admin@lumenforge.studio",
    "password": "LumenAdmin2026!"
})
check("/api/auth/login", r)
token = r.json().get("access_token", "")
role = r.json().get("user", {}).get("role")
print(f"       role={role}, token_len={len(token)}")

headers = {"Authorization": f"Bearer {token}"}

# Admin stats
r = client.get("/api/admin/stats", headers=headers)
check("/api/admin/stats", r)
print(f"       {r.json()}")

# Admin enquiries - check our submission is there
r = client.get("/api/admin/enquiries", headers=headers)
check("/api/admin/enquiries", r)
found = any(e.get("id") == enquiry_id for e in r.json())
print(f"       Submitted enquiry found in CRM: {found}")

# Update enquiry status
r = client.patch(f"/api/admin/enquiries/{enquiry_id}",
    json={"status": "in_progress", "admin_notes": "Assigned to Creative Director"},
    headers=headers)
check(f"/api/admin/enquiries/{enquiry_id} PATCH", r)

# Create broadcast session
templates = client.get("/api/templates").json().get("items", [])
t_id = templates[0]["id"] if templates else 1
r = client.post("/api/sessions",
    json={"template_id": t_id, "session_name": "VALORANT Masters Finals"},
    headers=headers)
check("/api/sessions POST", r, expected_status=201)
sess = r.json()
sid = sess.get("id", "")
print(f"       session_id={sid}, status={sess.get('status')}")

# Overlay HTML
r = client.get(f"/overlay/{sid}")
check(f"/overlay/{sid}", r)
print(f"       has WebSocket={('WebSocket' in r.text)}, bytes={len(r.text)}")

print("\n=== ALL ENDPOINT TESTS COMPLETE ===")


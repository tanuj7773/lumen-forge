import urllib.request, json

def check(label, url):
    try:
        r = urllib.request.urlopen(url, timeout=5)
        data = json.loads(r.read())
        print(f"OK  {label}: {data}")
        return data
    except Exception as e:
        print(f"ERR {label}: {e}")
        return None

check("health", "http://localhost:8000/health")
data = check("templates", "http://localhost:8000/api/templates")
if data:
    for t in data:
        print(f"    ID={t.get('id')} name={t.get('name')}")


"""Запуск на свежем демонаборе при работающем API."""
import json
from urllib.request import Request, urlopen
from uuid import uuid4

base = "http://127.0.0.1:8000/api/demo"

def request(path, data=None):
    body = None if data is None else json.dumps(data).encode()
    with urlopen(Request(base+path, data=body, headers={"Content-Type":"application/json"}),timeout=10) as response:
        return json.load(response)

def progress(d):
    return (d["smiles"],d["total"],d["percent"],d["qualified"])

before = progress(request("/home"))
assert before == (5,7,71,4), before
event = {"operation_id":str(uuid4())}
after = progress(request("/payments",event))
assert after == (6,8,75,5), after
assert progress(request("/payments",event)) == after
assert progress(request("/home")) == after
print("OK:",before,"->",after,"; retry and reload OK")


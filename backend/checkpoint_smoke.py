"""Run against a fresh demo stack. Writes test purchases and a test account."""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

BASE = os.getenv("SMILE_TEST_URL", "http://127.0.0.1:8000") + "/api/demo"


def request(path, data=None, token=None, method=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = None if data is None else json.dumps(data).encode("utf-8")
    with urlopen(Request(BASE + path, data=body, headers=headers, method=method), timeout=10) as response:
        return json.load(response) if response.status != 204 else None


def login(name):
    return request("/auth/login", {"login": name, "password": "demo12345"})["token"]


def failed(code, path, data=None, token=None):
    try:
        request(path, data, token)
    except HTTPError as error:
        assert error.code == code, error.read().decode()
    else:
        raise AssertionError(f"Expected HTTP {code} for {path}")


def progress(view):
    return view["smiles"], view["total"], view["qualified"]


if __name__ == "__main__":
    failed(401, "/home")
    marina, artem = login("marina"), login("artem")
    assert progress(request("/home", token=marina)) == (5, 7, 4)
    assert progress(request("/home", token=artem)) == (0, 0, 0)
    marina_id = request("/auth/me", token=marina)["id"]
    baseline = request("/profiles/" + marina_id, token=artem)["points"]
    smile = {"operation_id": str(uuid4()), "method": "smile"}
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda _: request("/payments", smile, marina), range(2)))
    assert all(progress(r) == (6, 8, 5) and r["notification"]["title"] == "Оплата улыбкой прошла" for r in results)
    failed(409, "/payments", {**smile, "method": "card"}, marina)
    assert progress(request("/home", token=artem)) == (0, 0, 0)
    rows = request("/league", token=artem)["members"]
    assert next(row for row in rows if row["id"] == marina_id)["points"] == baseline + 50
    for _ in range(2):
        result = request("/challenge/claim", token=marina, method="POST")
        assert result["challengeClaimed"] and result["multiplier"] == 3
    public = request("/profiles/" + marina_id, token=artem)
    assert public["points"] == baseline + 100 and public["streak"] is None
    card = request("/payments", {**smile, "method": "card"}, artem)
    assert progress(card) == (0, 1, 0) and card["notification"]["title"] == "На этой кассе можно улыбкой"
    assert request("/profiles/me", token=artem)["points"] == 0
    credentials = {"login": "qa_" + uuid4().hex[:8], "password": "localQA9876", "name": "Участник QA"}
    created = request("/auth/signup", credentials)
    failed(409, "/auth/signup", credentials)
    assert any(row["id"] == created["account"]["id"] for row in request("/league", token=marina)["members"])
    request("/auth/logout", token=created["token"], method="POST")
    failed(401, "/auth/me", token=created["token"])
    renewed = request("/auth/login", credentials)
    assert renewed["account"] == created["account"]
    assert progress(request("/home", token=marina)) == (6, 8, 5)
    print("Accounts, isolated histories, shared rankings, both notices, request replay and logout OK")

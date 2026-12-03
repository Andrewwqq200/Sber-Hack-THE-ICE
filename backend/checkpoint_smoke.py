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


def earned(view):
    return {item["id"] for item in view["achievements"] if item["earned"]}


if __name__ == "__main__":
    failed(401, "/home")
    marina, artem = login("marina"), login("artem")
    assert progress(request("/home", token=marina)) == (5, 7, 4)
    assert progress(request("/home", token=artem)) == (0, 0, 0)
    assert earned(request("/home", token=marina)) == {"first-smile", "streak-3", "five-shops"}
    assert earned(request("/home", token=artem)) == set()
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
    failed(409, "/trials/share/claim", {}, artem)
    failed(404, "/trials/unknown/claim", {}, marina)
    for _ in range(2):
        result = request("/trials/share/claim", token=marina, method="POST")
        assert not result["challengeClaimed"] and [row["bonus"] for row in result["rewards"]] == [50]
    for _ in range(2):
        result = request("/trials/five-smiles/claim", token=marina, method="POST")
        assert result["challengeClaimed"] and result["multiplier"] == 3
        assert "challenge" in earned(result) and sorted(row["bonus"] for row in result["rewards"]) == [50, 100]
    failed(409, "/streak/10/claim", {}, marina)
    failed(404, "/streak/5/claim", {}, marina)
    for _ in range(2):
        result = request("/streak/3/claim", token=marina, method="POST")
        assert sorted(row["bonus"] for row in result["rewards"]) == [15, 50, 100] and result["balance"] == 165
    assert [(row["days"], row["bonus"]) for row in result["streakRewards"]] == [(3, 15), (10, 40), (30, 100), (100, 1000)]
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

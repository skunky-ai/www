import base64
import json
import logging

import azure.functions as func

from directory_store import (
    ATTRIBUTION, SEARCH, SOURCE, by_id, connect, digest, process, read_catalog,
    saved_results, search_id, submit,
)


app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)


def reply(data, status=200):
    return func.HttpResponse(
        json.dumps(data, ensure_ascii=False), status_code=status, mimetype="application/json",
        charset="utf-8", headers={"Cache-Control": "private, no-store"},
    )


def operator(req):
    try:
        header = req.headers.get("x-ms-client-principal", "")
        principal = json.loads(base64.b64decode(header, validate=True))
        if principal["identityProvider"] == "aad" and "skunky-operator" in principal["userRoles"]:
            return digest(principal["identityProvider"], principal["userId"])
    except (TypeError, ValueError, KeyError):
        pass
    return None


def summary(row):
    return {
        "id": row[f"{SEARCH}id"], "query": row["sw_name"], "mode": row["sw_mode"],
        "limit": row["sw_limit"], "count": row["sw_resultcount"], "status": row["sw_status"],
        "enabled": row["sw_enabled"], "release": row.get("sw_release"),
        "source": SOURCE, "attribution": ATTRIBUTION,
    }


@app.route(route="directory/searches", methods=["GET", "POST"])
def searches(req: func.HttpRequest) -> func.HttpResponse:
    requester = operator(req)
    if not requester:
        return reply({"error": "A Skunky operator account is required."}, 403)

    try:
        with connect() as client:
            if req.method == "GET":
                rows = client.records.list(
                    SEARCH, filter=f"sw_requester eq '{requester}'", orderby=["createdon desc"], top=100,
                )
                return reply({"searches": [summary(row) for row in rows]})

            if (len(req.get_body()) > 2048
                    or req.headers.get("content-type", "").split(";", 1)[0] != "application/json"):
                return reply({"error": "Send a JSON search request."}, 415)
            data = req.get_json()
            if not isinstance(data, dict):
                raise ValueError("Send an object describing the search.")
            identifier = search_id(data.get("id"))
            query = data.get("query")
            mode = data.get("mode")
            if not isinstance(query, str) or not isinstance(mode, str):
                raise ValueError("Enter a search and select a collection mode.")
            row, created = submit(client, identifier, requester, query.strip(), mode)
            if mode == "once" and created:
                row = process(client, row, read_catalog())
            return reply(summary(row), 202 if row["sw_status"] == "queued" else 200)
    except ValueError as error:
        return reply({"error": str(error)}, 400)
    except Exception as error:
        logging.error("Directory search storage failure: %s", type(error).__name__)
        return reply({"error": "Dataverse could not confirm the search. Retry this request."}, 503)


@app.route(route="directory/searches/{identifier}", methods=["GET", "PATCH"])
def search(req: func.HttpRequest) -> func.HttpResponse:
    requester = operator(req)
    if not requester:
        return reply({"error": "A Skunky operator account is required."}, 403)

    try:
        identifier = search_id(req.route_params.get("identifier"))
        with connect() as client:
            row = by_id(client, identifier, requester)
            if not row:
                return reply({"error": "Search not found."}, 404)
            if req.method == "PATCH":
                if (req.headers.get("content-type", "").split(";", 1)[0] != "application/json"
                        or len(req.get_body()) > 128 or req.get_json() != {"enabled": False}
                        or row["sw_mode"] != "continuous"):
                    raise ValueError("Only an active continuous search can be stopped.")
                client.records.update(SEARCH, identifier, {"sw_enabled": False})
                row["sw_enabled"] = False
                return reply(summary(row))

            after = int(req.params.get("after", "0"))
            limit = int(req.params.get("limit", "20"))
            if not 0 <= after <= 50000 or not 1 <= limit <= 1000:
                raise ValueError("Invalid results page.")
            release = req.params.get("release")
            if release and release != row.get("sw_release"):
                return reply({"error": "A newer collection is ready. Refresh the results and try again."}, 409)
            current = summary(row)
            current["rows"] = saved_results(client, identifier, row["sw_release"], after, limit) if current["release"] else []
            return reply(current)
    except ValueError as error:
        return reply({"error": str(error)}, 400)
    except Exception as error:
        logging.error("Directory result storage failure: %s", type(error).__name__)
        return reply({"error": "Dataverse could not confirm the results. Please retry."}, 503)

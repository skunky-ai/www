import gzip
import hashlib
import json
import os
import re
import unicodedata
from functools import lru_cache
from itertools import islice
from pathlib import Path
from uuid import UUID

from azure.identity import ClientSecretCredential
from PowerPlatform.Dataverse.client import DataverseClient
from PowerPlatform.Dataverse.core.errors import HttpError
from PowerPlatform.Dataverse.models.upsert import UpsertItem


SEARCH = "sw_skunkysearch"
RESULT = "sw_skunkyresult"
LIMITS = {"once": 500, "continuous": 50000}
SOURCE = "Overture Maps Foundation"
ATTRIBUTION = "https://docs.overturemaps.org/attribution/#places"
IGNORED_WORDS = frozenset(
    "a an and any for find get give in lead leads list local me of please registered sa search show "
    "south african africa the business businesses companies company contacts with".split()
)


def normalise(value):
    text = unicodedata.normalize("NFKD", value.lower())
    text = "".join(char for char in text if not unicodedata.combining(char))
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def parse_search(query, mode):
    if not isinstance(query, str) or not query.strip() or len(query) > 100 or mode not in LIMITS:
        raise ValueError("Enter a search of up to 100 characters and select a collection mode.")
    cleaned = re.sub(r"\b\d{1,3}(?:,\d{3})+\b", lambda match: match[0].replace(",", ""), query)
    words = normalise(cleaned).split()
    count = next((index for index, word in enumerate(words) if word.isdigit()), None)
    limit = int(words.pop(count)) if count is not None else 100
    if not 1 <= limit <= LIMITS[mode]:
        raise ValueError(f"Choose a count from 1 to {LIMITS[mode]:,} for this mode.")
    return limit, tuple(word for word in words if word not in IGNORED_WORDS)


def digest(*parts):
    return hashlib.sha256("\0".join(parts).encode()).hexdigest()


def search_id(value):
    if not isinstance(value, str):
        raise ValueError("The search identifier is invalid.")
    try:
        return str(UUID(value))
    except ValueError:
        raise ValueError("The search identifier is invalid.") from None


@lru_cache(maxsize=1)
def read_catalog(path=None):
    location = Path(path) if path else Path(__file__).with_name("contacts.json.gz")
    with gzip.open(location, "rt", encoding="utf-8") as stream:
        catalog = json.load(stream)
    if (catalog.get("version") != 1 or not catalog.get("records")
            or not re.fullmatch(r"\d{4}-\d{2}-\d{2}\.\d+", catalog.get("release", ""))):
        raise RuntimeError("The business contact catalog is unavailable.")
    return catalog


def connect():
    environment = os.environ["SKUNKY_DATAVERSE_URL"].rstrip("/")
    credential = ClientSecretCredential(
        os.environ["SKUNKY_DATAVERSE_TENANT"], os.environ["SKUNKY_DATAVERSE_CLIENT"],
        os.environ["SKUNKY_DATAVERSE_SECRET"],
    )
    return DataverseClient(environment, credential)


def by_id(client, identifier, requester):
    return client.records.list(
        SEARCH, filter=f"{SEARCH}id eq {identifier} and sw_requester eq '{requester}'", top=1,
    ).first()


def submit(client, identifier, requester, query, mode):
    limit, _ = parse_search(query, mode)
    existing = by_id(client, identifier, requester)
    if existing:
        if existing["sw_name"] != query or existing["sw_mode"] != mode:
            raise ValueError("This search identifier already belongs to a different search.")
        return existing, False

    row = {
        f"{SEARCH}id": identifier, "sw_requester": requester, "sw_name": query,
        "sw_mode": mode, "sw_limit": limit, "sw_status": "queued",
        "sw_enabled": mode == "continuous", "sw_resultcount": 0,
    }
    try:
        client.records.create(SEARCH, row)
    except HttpError:
        recovered = by_id(client, identifier, requester)
        if recovered and recovered["sw_name"] == query and recovered["sw_mode"] == mode:
            return recovered, False
        raise
    return row, True


def matching_contacts(catalog, terms, limit):
    matches = 0
    for row in catalog["records"]:
        searchable = normalise(" ".join((row["name"], row["address"], row["category"])))
        if all(term in searchable for term in terms):
            matches += 1
            yield matches, row
            if matches == limit:
                return


def make_result(identifier, release, rank, row):
    return UpsertItem(
        alternate_key={"sw_resultkey": digest(identifier, release, row["sourceId"])},
        record={
            "sw_searchkey": identifier, "sw_release": release, "sw_rank": rank,
            "sw_sourcekey": row["sourceId"], "sw_name": row["name"][:100],
            "sw_businessname": row["name"], "sw_email": row["email"],
            "sw_mobile": row["mobile"], "sw_address": row["address"], "sw_category": row["category"],
        },
    )


def process(client, search, catalog):
    identifier = search[f"{SEARCH}id"]
    release = catalog["release"]
    limit, terms = parse_search(search["sw_name"], search["sw_mode"])
    checkpoint = client.records.list(
        RESULT, filter=f"sw_searchkey eq '{identifier}' and sw_release eq '{release}'",
        select=["sw_rank"], orderby=["sw_rank desc"], top=1,
    ).first()
    count = checkpoint["sw_rank"] if checkpoint else 0
    remaining = islice(matching_contacts(catalog, terms, limit), count, None)
    results = (make_result(identifier, release, rank, row) for rank, row in remaining)
    while batch := list(islice(results, 500)):
        client.records.upsert(RESULT, batch)
        count += len(batch)
    changes = {"sw_release": release, "sw_resultcount": count, "sw_status": "complete"}
    client.records.update(SEARCH, identifier, changes)
    return {**dict(search), **changes}


def saved_results(client, identifier, release, after, limit):
    rows = client.records.list(
        RESULT, filter=f"sw_searchkey eq '{identifier}' and sw_release eq '{release}' and sw_rank gt {after}",
        orderby=["sw_rank asc"], top=limit,
        select=["sw_businessname", "sw_email", "sw_mobile", "sw_address", "sw_sourcekey", "sw_rank"],
    )
    return [{"name": row["sw_businessname"], "email": row["sw_email"], "mobile": row["sw_mobile"],
             "address": row["sw_address"], "sourceId": row["sw_sourcekey"], "rank": row["sw_rank"]}
            for row in rows]

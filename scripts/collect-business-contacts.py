import gzip
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

import duckdb
import phonenumbers


CATALOG = "https://stac.overturemaps.org"
BOUNDS = (16, -35, 33, -22)
EMAIL = re.compile(r"[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+")
LICENSE = "https://docs.overturemaps.org/attribution/#places"
PROVINCES = {
    "EC": "Eastern Cape", "FS": "Free State", "GP": "Gauteng", "KZN": "KwaZulu-Natal",
    "LP": "Limpopo", "MP": "Mpumalanga", "NC": "Northern Cape", "NW": "North West",
    "WC": "Western Cape",
}


def fetch_json(url):
    with urlopen(url, timeout=20) as response:
        return json.load(response)


def place_files(release):
    base = f"{CATALOG}/{release}/places/place/"
    collection = fetch_json(base + "collection.json")
    items = [link["href"] for link in collection["links"]
             if link["rel"] == "item" and link["href"].startswith(base)]
    with ThreadPoolExecutor(max_workers=6) as pool:
        documents = list(pool.map(fetch_json, items))

    west, south, east, north = BOUNDS
    files = []
    for item in documents:
        left, bottom, right, top = item["bbox"]
        if left <= east and right >= west and bottom <= north and top >= south:
            files.append(item["assets"]["aws"]["href"])
    if not files:
        raise RuntimeError("No Overture Places files cover South Africa.")
    return files


def business_mobile(phones):
    for raw in phones:
        try:
            phone = phonenumbers.parse(raw, "ZA")
        except phonenumbers.NumberParseException:
            continue
        if (phonenumbers.region_code_for_number(phone) == "ZA"
                and phonenumbers.number_type(phone) == phonenumbers.PhoneNumberType.MOBILE
                and not phone.extension):
            return phonenumbers.format_number(phone, phonenumbers.PhoneNumberFormat.E164)
    return ""


def make_contact(place):
    source_id, raw_name, category, emails, phones, addresses = place
    name = (raw_name or "").strip()
    email = next((value for raw in emails if EMAIL.fullmatch(value := raw.strip())), "")
    mobile = business_mobile(phones)
    if not (name and email and mobile):
        return None

    for item in addresses:
        street = (item.get("freeform") or "").strip(" ,")
        city = (item.get("locality") or "").strip(" ,")
        region = (item.get("region") or "").strip(" ,")
        region = PROVINCES.get(region.removeprefix("ZA-"), region)
        postcode = (item.get("postcode") or "").strip(" ,")
        if item.get("country") != "ZA" or not street or street.casefold() == city.casefold():
            continue
        if re.search(r"\b(?:P\.?\s*O\.?\s+Box|Private Bag)\b", street, re.IGNORECASE):
            continue

        address = street
        for part in (city, region, postcode, "South Africa"):
            if part and not re.search(rf"(?<!\w){re.escape(part)}(?!\w)", address, re.IGNORECASE):
                address += f", {part}"
        return {
            "sourceId": source_id, "name": name, "email": email, "mobile": mobile,
            "address": address, "city": city, "region": region, "category": category or "",
        }
    return None


def collect(files):
    query = """
        SELECT id, names.primary, basic_category, emails, phones, addresses
        FROM read_parquet(?)
        WHERE bbox.xmin BETWEEN 16 AND 33 AND bbox.ymin BETWEEN -35 AND -22
          AND operating_status IS DISTINCT FROM 'permanently_closed'
          AND basic_category IS NOT NULL
          AND NOT regexp_matches(basic_category, '(^|_)(government|military|worship|religious|cemetery|prison)(_|$)')
          AND basic_category NOT IN ('public_fountain', 'public_restroom', 'police_station')
          AND len(emails) > 0 AND len(phones) > 0
          AND list_contains(list_transform(addresses, a -> a.country), 'ZA')
        ORDER BY id
    """
    contacts = {}
    with duckdb.connect(config={"threads": 4, "memory_limit": "768MiB", "http_timeout": 60}) as conn:
        conn.execute("INSTALL httpfs")
        conn.execute("LOAD httpfs")
        cursor = conn.execute(query, [files])
        while batch := cursor.fetchmany(2000):
            for place in batch:
                if contact := make_contact(place):
                    key = tuple(contact[field].casefold() for field in ("name", "mobile", "address"))
                    contacts.setdefault(key, contact)
    return sorted(contacts.values(), key=lambda row: (row["name"].casefold(), row["sourceId"]))


def main(output):
    release = fetch_json(f"{CATALOG}/catalog.json")["latest"]
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}\.\d+", release):
        raise RuntimeError("Unexpected Overture Places release.")
    records = collect(place_files(release))
    if not records:
        raise RuntimeError("Refusing to publish a contact directory with no complete records.")

    target = Path(output)
    temporary = target.with_suffix(".tmp")
    payload = {
        "version": 1, "release": release, "source": "Overture Maps Foundation",
        "license": LICENSE, "collectedAt": datetime.now(timezone.utc).isoformat(), "records": records,
    }
    if target.suffix == ".gz":
        with gzip.open(temporary, "wt", encoding="utf-8") as stream:
            json.dump(payload, stream, ensure_ascii=False, separators=(",", ":"))
    else:
        temporary.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(target)
    print(f"Collected {len(records):,} complete South African business contacts from Overture {release}.")


if __name__ == "__main__":
    main(sys.argv[1])

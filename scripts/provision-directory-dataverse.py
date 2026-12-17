import argparse
import time

from azure.identity import AzureCliCredential
from PowerPlatform.Dataverse.client import DataverseClient


SOLUTION = "SkunkyCollection"


def text(label, length=200):
    return {"type": "string", "display_name": label, "max_length": length}


SEARCH_COLUMNS = {
    "Requester": text("Requester", 64),
    "Mode": text("Collection mode", 16),
    "Limit": {"type": "int", "min_value": 1, "max_value": 50000, "display_name": "Requested results"},
    "Status": text("Search status", 16),
    "Enabled": {"type": "bool", "display_name": "Continuous collection enabled"},
    "Release": text("Completed data release", 24),
    "ResultCount": {"type": "int", "min_value": 0, "max_value": 50000, "display_name": "Saved results"},
}

RESULT_COLUMNS = {
    "BusinessName": text("Business name", 1000),
    "Email": text("Business email", 320),
    "Mobile": text("Business mobile", 20),
    "Address": text("Business address", 2000),
    "Category": text("Business category"),
    "SourceKey": text("Overture place identifier", 100),
    "Release": text("Overture data release", 24),
    "SearchKey": text("Skunky search identifier", 36),
    "ResultKey": text("Idempotent result key", 64),
    "Rank": {"type": "int", "min_value": 1, "max_value": 50000, "display_name": "Position in results"},
}


def ensure_table(client, prefix, name, label, fields):
    schema = f"{prefix}_{name}"
    columns = {f"{prefix}_{key}": definition for key, definition in fields.items()}
    table = client.tables.get(schema.lower())
    if table is None:
        table = client.tables.create(
            schema, columns, solution=SOLUTION, primary_column=f"{prefix}_Name", display_name=label,
        )
    print(f"Verified {label}: {table.logical_name} ({table.entity_set_name}).", flush=True)
    return table.logical_name


def main():
    parser = argparse.ArgumentParser(description="Provision dedicated Skunky tables in Dataverse.")
    parser.add_argument("--url", required=True)
    parser.add_argument("--tenant", required=True)
    parser.add_argument("--publisher", required=True, help="Existing Dataverse publisher unique name")
    args = parser.parse_args()
    if not args.publisher.isalnum():
        parser.error("Pass the unique name of the existing publisher.")

    with DataverseClient(args.url, AzureCliCredential(tenant_id=args.tenant)) as client:
        publisher = client.records.list(
            "publisher", filter=f"uniquename eq '{args.publisher}'",
            select=["publisherid", "customizationprefix"], top=1,
        ).first()
        if not publisher:
            raise RuntimeError("The requested publisher is missing from this environment.")
        prefix = publisher["customizationprefix"]
        solution = client.records.list("solution", filter=f"uniquename eq '{SOLUTION}'", top=1).first()
        if not solution:
            client.records.create("solution", {
                "uniquename": SOLUTION, "friendlyname": "Skunky Collection", "version": "1.0.0.0",
                "publisherid@odata.bind": f"/publishers({publisher['publisherid']})",
            })

        ensure_table(client, prefix, "SkunkySearch", "Skunky Search", SEARCH_COLUMNS)
        results = ensure_table(client, prefix, "SkunkyResult", "Skunky Result", RESULT_COLUMNS)
        key_name = f"{prefix}_SkunkyResultUnique"
        for attempt in range(12):
            keys = client.tables.get_alternate_keys(results)
            if key := next((value for value in keys if value.schema_name == key_name), None):
                if key.status.casefold() == "active":
                    print(f"Verified alternate key {key_name}.")
                    return
            elif attempt == 0:
                client.tables.create_alternate_key(results, key_name, [f"{prefix}_resultkey"])
            time.sleep(5)
        raise RuntimeError("The Dataverse result key is not active yet. Check its status before activation.")


if __name__ == "__main__":
    main()

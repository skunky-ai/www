import sys
from datetime import datetime, timedelta, timezone

from directory_store import SEARCH, connect, process, read_catalog


def main(path):
    catalog = read_catalog(path)
    # A queued one-time request is retried here if its HTTP execution could not finish.
    cutoff = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat(timespec="seconds")
    pending = f"sw_mode eq 'once' and sw_status eq 'queued' and createdon lt {cutoff}"
    continuous = "sw_mode eq 'continuous' and sw_enabled eq true"
    failed = 0
    with connect() as client:
        searches = client.records.list(SEARCH, filter=f"({pending}) or ({continuous})")
        for search in searches:
            if search.get("sw_release") == catalog["release"]:
                continue
            try:
                completed = process(client, search, catalog)
                print(f"Search {completed[f'{SEARCH}id']}: {completed['sw_resultcount']:,} results saved.", flush=True)
            except Exception as error:
                failed += 1
                print(f"Search {search[f'{SEARCH}id']} could not finish: {type(error).__name__}.", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    if sys.argv[1] == "--check":
        from directory_store import RESULT

        with connect() as client:
            for table in (SEARCH, RESULT):
                client.records.list(table, top=1, select=[f"{table}id"])
        print("Dataverse application access verified on both Skunky tables.")
    else:
        sys.exit(main(sys.argv[1]))

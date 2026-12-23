import importlib.util
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "directory" / "api"))
from directory_store import RESULT, SEARCH, digest, parse_search, process


module_spec = importlib.util.spec_from_file_location(
    "business_contacts", ROOT / "scripts" / "collect-business-contacts.py"
)
contacts = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(contacts)


class DirectoryTests(unittest.TestCase):
    def test_address_and_mobile_come_from_published_contact_fields(self):
        place = (
            "source-1", "Demo Bakery", "restaurant", ["desk@example.com"],
            ["021 555 0123", "082 123 4567"],
            [{"freeform": "12 Sample Street", "locality": "Cape Town", "region": "ZA-WC", "country": "ZA"}],
        )
        row = contacts.make_contact(place)
        self.assertEqual(row["email"], "desk@example.com")
        self.assertEqual(row["mobile"], "+27821234567")
        self.assertEqual(row["address"], "12 Sample Street, Cape Town, Western Cape, South Africa")
        self.assertIsNone(contacts.make_contact((*place[:4], ["021 555 0123"], place[5])))
        self.assertIsNone(contacts.make_contact((*place[:5], [{"country": "ZA", "locality": "Cape Town"}])))

    def test_continuous_range_and_existing_search_text(self):
        self.assertEqual(parse_search("50,000 local SA businesses", "continuous"), (50000, ()))
        self.assertEqual(parse_search("100 local sa business for leads", "once"), (100, ()))
        self.assertEqual(parse_search("5 solar companies in Gauteng", "once"), (5, ("solar", "gauteng")))
        with self.assertRaisesRegex(ValueError, "1 to 500"):
            parse_search("501 local businesses", "once")
        with self.assertRaisesRegex(ValueError, "50,000"):
            parse_search("50,001 businesses", "continuous")

    def test_resumes_and_only_marks_complete_after_every_row_is_saved(self):
        records = Mock()
        records.list.return_value.first.return_value = {"sw_rank": 500}
        client = SimpleNamespace(records=records)
        identifier = "e137c738-7aa9-4c39-a412-c7dbd33750e9"
        search = {f"{SEARCH}id": identifier, "sw_mode": "continuous", "sw_name": "1051 local businesses"}
        row = {"name": "Demo Bakery", "email": "desk@example.com", "mobile": "+27821234567",
               "address": "Cape Town", "category": "restaurant"}
        catalog = {"release": "2026-12-16.0", "records": [dict(row, sourceId=str(i)) for i in range(1051)]}

        records.upsert.side_effect = [None, RuntimeError("network interrupted")]
        with self.assertRaisesRegex(RuntimeError, "network interrupted"):
            process(client, search, catalog)
        records.update.assert_not_called()

        records.reset_mock()
        records.list.return_value.first.return_value = {"sw_rank": 1000}
        records.upsert.side_effect = None
        completed = process(client, search, catalog)
        table, values = records.upsert.call_args.args
        self.assertEqual(table, RESULT)
        self.assertEqual(len(values), 51)
        self.assertEqual(values[0].alternate_key, {"sw_resultkey": digest(identifier, catalog["release"], "1000")})
        self.assertEqual(completed["sw_resultcount"], 1051)
        self.assertEqual(completed["sw_status"], "complete")
        records.update.assert_called_once()


if __name__ == "__main__":
    unittest.main()

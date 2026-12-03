"""Download today's and any published next-day exchange rates from the Bank of Russia."""

import json
import re
import sys
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

BANK = "https://www.cbr.ru"
REQUIRED = {"USD", "EUR", "CNY", "KRW", "JPY", "RUB"}
RUBLE = {"value": "1", "nominal": 1, "name": "Российский рубль"}


class RateTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        if tag == "td" and self.row is not None:
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag == "td" and self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        if tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = self.cell = None


def rate(nominal, value, name):
    amount = value.strip().replace(",", ".")
    units = int("".join(nominal.split()))
    if not re.fullmatch(r"\d+(\.\d+)?", amount) or float(amount) <= 0 or units <= 0 or not name.strip():
        raise ValueError(f"Invalid rate for {name!r}")
    return {"value": amount, "nominal": units, "name": name.strip()}


def parse_xml(body):
    root = ET.fromstring(body)
    if root.tag != "ValCurs":
        raise ValueError("Unexpected XML response")
    effective = datetime.strptime(root.attrib["Date"], "%d.%m.%Y").date()
    rates = {item.findtext("CharCode"): rate(
        item.findtext("Nominal", ""), item.findtext("Value", ""), item.findtext("Name", "")
    ) for item in root.findall("Valute")}
    return effective, rates


def parse_table(body):
    page = body.decode("utf-8-sig")
    match = re.search(r"установил\s+с\s+(\d{2}\.\d{2}\.\d{4})\s+следующие\s+курсы", page)
    if not match:
        raise ValueError("No effective date in the Bank of Russia table")
    effective = datetime.strptime(match[1], "%d.%m.%Y").date()
    table = RateTable()
    table.feed(page)
    rates = {
        row[1]: rate(row[2], row[4], row[3])
        for row in table.rows
        if len(row) == 5 and re.fullmatch(r"\d{3}", row[0]) and re.fullmatch(r"[A-Z]{3}", row[1])
    }
    return effective, rates


def download(day):
    xml_url = BANK + "/scripts/XML_daily.asp?" + urlencode({"date_req": day.strftime("%d/%m/%Y")})
    table_url = BANK + "/currency_base/daily/?" + urlencode({
        "UniDbQuery.Posted": "True", "UniDbQuery.To": day.strftime("%d.%m.%Y")
    })
    for url, parser in [(xml_url, parse_xml), (table_url, parse_table)]:
        try:
            request = Request(url, headers={"User-Agent": "DomAvtoRates/1.0", "Cache-Control": "no-cache"})
            with urlopen(request, timeout=15) as response:
                effective, rates = parser(response.read())
            rates["RUB"] = RUBLE
            if effective > day or not REQUIRED <= rates.keys():
                raise ValueError(f"Unusable rates effective {effective} for {day}")
            return {
                "date": effective.isoformat(), "verifiedFor": day.isoformat(),
                "source": url, "rates": dict(sorted(rates.items())),
            }
        except (OSError, ValueError, ET.ParseError, KeyError) as error:
            print(f"{url}: {error}", file=sys.stderr)
    raise RuntimeError(f"No Bank of Russia rates verified for {day}")


def main():
    output = Path(sys.argv[1])
    previous = json.loads(output.read_text(encoding="utf-8"))
    today = datetime.now(ZoneInfo("Europe/Moscow")).date()
    tomorrow = today + timedelta(days=1)
    snapshot = download(today)
    existing = [previous, previous.get("upcoming", previous)]
    last_effective = max((item["date"] for item in existing if item["date"] <= today.isoformat()), default="")
    if last_effective > snapshot["date"]:
        raise RuntimeError("Bank response would replace a newer effective rate set")

    try:
        upcoming = download(tomorrow)
    except RuntimeError as error:
        print(error, file=sys.stderr)
        upcoming = previous.get("upcoming", {})
    if upcoming.get("date") == tomorrow.isoformat():
        snapshot["upcoming"] = upcoming

    output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Checked Bank of Russia rates for {today}: {len(snapshot['rates'])} currencies, "
          f"effective {snapshot['date']}; CNY {snapshot['rates']['CNY']['value']}")


if __name__ == "__main__":
    main()

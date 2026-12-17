export const provinces = {
  "ZA-EC": "Eastern Cape", "ZA-FS": "Free State", "ZA-GP": "Gauteng",
  "ZA-KZN": "KwaZulu-Natal", "ZA-LP": "Limpopo", "ZA-MP": "Mpumalanga",
  "ZA-NC": "Northern Cape", "ZA-NW": "North West", "ZA-WC": "Western Cape"
};

export function normalise(value) {
  return value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

const filler = new Set("a an and any for find get give in lead leads list local me of please registered sa search show south african africa the business businesses companies company".split(" "));

export function parseQuery(value) {
  const words = normalise(value).split(/\s+/);
  const count = words.find(word => /^\d+$/.test(word));
  const limit = count === undefined ? 100 : Number(count);
  if (limit < 1 || limit > 500) throw new Error("Choose a result count between 1 and 500.");
  const terms = words.filter(word => word && word !== count && !filler.has(word));
  return {limit, terms};
}

export function matches(record, terms) {
  const text = normalise([record.name, record.city, record.province, record.lei, record.registration].join(" "));
  return terms.every(term => text.includes(term));
}

function company(item) {
  const entity = item.attributes?.entity;
  const lei = item.id;
  if (!/^[A-Z0-9]{20}$/.test(lei) || entity?.legalAddress?.country !== "ZA" ||
      entity.status !== "ACTIVE" || entity.category !== "GENERAL" ||
      entity.registeredAt?.id !== "RA000531" || !entity.legalName?.name) return null;
  return {lei, name: entity.legalName.name, city: entity.legalAddress.city || "",
    province: provinces[entity.legalAddress.region] || entity.legalAddress.region || "",
    registration: entity.registeredAs || ""};
}

// Follow the provider's pagination using a fixed API origin and stable ordering.
export async function collect({terms = [], limit = Infinity, signal, onProgress} = {}) {
  const records = new Map();
  let pages = 1;
  for (let page = 1; page <= pages && records.size < limit; page++) {
    const url = new URL("https://api.gleif.org/api/v1/lei-records");
    url.search = new URLSearchParams({
      "filter[entity.legalAddress.country]": "ZA", "filter[entity.status]": "ACTIVE",
      "filter[entity.category]": "GENERAL", sort: "lei", "page[size]": "200", "page[number]": String(page)
    });
    const timeout = AbortSignal.timeout(20000);
    const response = await fetch(url, {signal: signal ? AbortSignal.any([signal, timeout]) : timeout});
    if (!response.ok) throw new Error("The GLEIF directory is unavailable.");
    const batch = await response.json();
    pages = batch.meta?.pagination?.lastPage;
    if (!Array.isArray(batch.data) || !Number.isInteger(pages) || pages < 1 || page > pages) {
      throw new Error("GLEIF returned an incomplete directory response.");
    }
    for (const item of batch.data) {
      const record = company(item);
      if (record && matches(record, terms)) records.set(record.lei, record);
      if (records.size === limit) break;
    }
    onProgress?.(records.size);
  }
  return [...records.values()];
}

// Deterministic record generator. Same input, same records, on every OS and Node version,
// which is the only way a matrix run can be compared across jobs.

const AREAS = {
  auth: { count: 20000, fields: ['id', 'email', 'role'] },
  cart: { count: 60000, fields: ['id', 'sku', 'quantity', 'price_cents'] },
  search: { count: 5000, fields: ['id', 'query', 'hits'] },
  checkout: { count: 45000, fields: ['id', 'order_id', 'total_cents'] },
  inventory: { count: 25000, fields: ['id', 'sku', 'on_hand'] },
  notifications: { count: 8000, fields: ['id', 'channel', 'attempts'] },
};

function hash(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function areaNames() {
  return Object.keys(AREAS);
}

export function makeRecords(area) {
  const spec = AREAS[area];
  if (!spec) throw new Error(`unknown area: ${area}`);
  const records = [];
  for (let i = 0; i < spec.count; i += 1) {
    const seed = hash(`${area}:${i}`);
    const record = { id: `${area}-${i}` };
    for (const field of spec.fields) {
      if (field === 'id') continue;
      record[field] = (seed % 97) + 1;
    }
    record.valid = seed % 41 !== 0;
    records.push(record);
  }
  return records;
}

// A validation that costs real time per record, so area durations differ for a reason
// and not because someone added a sleep.
export function validate(area, records) {
  let ok = 0;
  let bad = 0;
  const seen = new Set();
  for (const record of records) {
    let fine = record.valid;
    for (const [key, value] of Object.entries(record)) {
      if (key === 'id' || key === 'valid') continue;
      if (typeof value !== 'number' || value <= 0) fine = false;
    }
    // The kind of work a real data check does: ids must be unique, and the record must
    // survive a round trip through the serializer the API uses.
    if (seen.has(record.id)) fine = false;
    seen.add(record.id);
    const roundTrip = JSON.parse(JSON.stringify(record));
    if (roundTrip.id !== record.id) fine = false;
    if (fine) ok += 1;
    else bad += 1;
  }
  return { area, ok, bad, total: records.length };
}

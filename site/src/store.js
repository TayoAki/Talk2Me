// Where licenses and their one active device are kept: Postgres in
// production, memory in tests and local runs without DATABASE_URL.

/**
 * @typedef {{ id: string, email: string, name: string, key: string, issued: string,
 *   payment_intent: string | null, status: "active" | "refunded", created_at: Date }} License
 * @typedef {{ license_id: string, device: string, device_name: string, platform: string,
 *   activated_at: Date, last_seen: Date }} Activation
 */

export function memoryStore() {
  const licenses = new Map();
  const activations = new Map();
  const releases = [];
  return {
    async init() {},
    async createLicense(l) {
      if (!licenses.has(l.id)) {
        licenses.set(l.id, {
          payment_intent: null,
          status: "active",
          created_at: new Date(),
          ...l,
        });
      }
      return licenses.get(l.id);
    },
    async license(id) {
      return licenses.get(id) ?? null;
    },
    async licensesByEmail(email) {
      const e = email.trim().toLowerCase();
      return [...licenses.values()].filter((l) => l.email.toLowerCase() === e);
    },
    async refundByPaymentIntent(pi) {
      const hit = [...licenses.values()].filter((l) => l.payment_intent === pi);
      for (const l of hit) l.status = "refunded";
      return hit.map((l) => l.id);
    },
    async activation(licenseId) {
      return activations.get(licenseId) ?? null;
    },
    /** Takes the license's one slot for `device`, unless another device has it. */
    async claim({ license_id, device, device_name, platform, at }) {
      const current = activations.get(license_id);
      if (current && current.device !== device) return { ok: false, current };
      const next = {
        license_id,
        device,
        device_name,
        platform,
        activated_at: current?.activated_at ?? at,
        last_seen: at,
      };
      activations.set(license_id, next);
      return { ok: true, current: next };
    },
    async touch(license_id, at) {
      const a = activations.get(license_id);
      if (a) a.last_seen = at;
    },
    async release(license_id, at) {
      const a = activations.get(license_id);
      if (!a) return null;
      activations.delete(license_id);
      releases.push({ license_id, device: a.device, released_at: at });
      return a;
    },
    async releasesSince(license_id, since) {
      return releases.filter((r) => r.license_id === license_id && r.released_at >= since).length;
    },
  };
}

const SCHEMA = `
create table if not exists licenses (
  id text primary key,
  email text not null,
  name text not null default '',
  key text not null,
  issued text not null,
  payment_intent text,
  status text not null default 'active',
  created_at timestamptz not null default now()
);
create index if not exists licenses_email on licenses (lower(email));
create index if not exists licenses_payment_intent on licenses (payment_intent);
create table if not exists activations (
  license_id text primary key references licenses (id),
  device text not null,
  device_name text not null default '',
  platform text not null default '',
  activated_at timestamptz not null,
  last_seen timestamptz not null
);
create table if not exists releases (
  id bigserial primary key,
  license_id text not null references licenses (id),
  device text not null,
  released_at timestamptz not null
);
create index if not exists releases_license on releases (license_id, released_at);
`;

export async function postgresStore(url) {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({
    connectionString: url,
    ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0] ?? null;
  return {
    async init() {
      await pool.query(SCHEMA);
    },
    async createLicense(l) {
      await pool.query(
        `insert into licenses (id, email, name, key, issued, payment_intent)
         values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing`,
        [l.id, l.email, l.name ?? "", l.key, l.issued, l.payment_intent ?? null],
      );
      return one("select * from licenses where id = $1", [l.id]);
    },
    license: (id) => one("select * from licenses where id = $1", [id]),
    async licensesByEmail(email) {
      return (
        await pool.query(
          "select * from licenses where lower(email) = lower($1) order by created_at",
          [email.trim()],
        )
      ).rows;
    },
    async refundByPaymentIntent(pi) {
      return (
        await pool.query(
          "update licenses set status = 'refunded' where payment_intent = $1 returning id",
          [pi],
        )
      ).rows.map((r) => r.id);
    },
    activation: (id) => one("select * from activations where license_id = $1", [id]),
    async claim({ license_id, device, device_name, platform, at }) {
      // One row per license: the insert wins only when the slot is free or
      // already this device's.
      const row = await one(
        `insert into activations (license_id, device, device_name, platform, activated_at, last_seen)
         values ($1, $2, $3, $4, $5, $5)
         on conflict (license_id) do update
           set device_name = excluded.device_name, platform = excluded.platform, last_seen = excluded.last_seen
           where activations.device = excluded.device
         returning *`,
        [license_id, device, device_name, platform, at],
      );
      if (row) return { ok: true, current: row };
      return {
        ok: false,
        current: await one("select * from activations where license_id = $1", [license_id]),
      };
    },
    async touch(license_id, at) {
      await pool.query("update activations set last_seen = $2 where license_id = $1", [
        license_id,
        at,
      ]);
    },
    async release(license_id, at) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const row = (
          await client.query("delete from activations where license_id = $1 returning *", [
            license_id,
          ])
        ).rows[0];
        if (row) {
          await client.query(
            "insert into releases (license_id, device, released_at) values ($1, $2, $3)",
            [license_id, row.device, at],
          );
        }
        await client.query("commit");
        return row ?? null;
      } catch (e) {
        await client.query("rollback");
        throw e;
      } finally {
        client.release();
      }
    },
    async releasesSince(license_id, since) {
      const row = await one(
        "select count(*)::int as n from releases where license_id = $1 and released_at >= $2",
        [license_id, since],
      );
      return row?.n ?? 0;
    },
    end: () => pool.end(),
  };
}

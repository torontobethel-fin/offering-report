'use strict';

const { Pool } = require('pg');
const { poolConfig } = require('./database-config.js');
const { BILLS } = require('../public/offering.js');

const LOGIN_WINDOW = "interval '15 minutes'";
const billColumns = BILLS.map((value) => `bill_${value}`);

// Sent as one query, which Postgres runs as a single transaction. The lock
// stops two servers starting together from creating the tables twice.
const SCHEMA = `
  SELECT pg_advisory_xact_lock(7300001);
  CREATE TABLE IF NOT EXISTS offerings (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    offering_date date NOT NULL,
    saved_at timestamptz NOT NULL DEFAULT now(),
    ${billColumns.map((column) => `${column} integer NOT NULL CHECK (${column} >= 0),`).join('\n    ')}
    bills_total_cents bigint NOT NULL,
    cheque_count integer NOT NULL CHECK (cheque_count >= 0),
    cheque_cents bigint NOT NULL CHECK (cheque_cents >= 0),
    total_cents bigint NOT NULL CHECK (total_cents > 0 AND total_cents = bills_total_cents + cheque_cents),
    counter1 text NOT NULL,
    counter2 text NOT NULL
  );
  CREATE INDEX IF NOT EXISTS offerings_date ON offerings (offering_date);
  CREATE TABLE IF NOT EXISTS login_attempts (
    address text NOT NULL,
    attempted_at timestamptz NOT NULL DEFAULT now()
  );
  -- Supabase can publish tables through a web API. Row level security with no
  -- policies blocks that; this app connects as the owner and is not affected.
  ALTER TABLE offerings ENABLE ROW LEVEL SECURITY;
  ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
`;

function createStore(connectionString, { max = 5 } = {}) {
  const pool = new Pool({ ...poolConfig(connectionString), max, connectionTimeoutMillis: 10000, idleTimeoutMillis: 5000 });
  // Without a listener, a dropped idle connection would stop the whole app.
  pool.on('error', (error) => console.error('Database connection lost:', error.message));

  let schemaReady = null;
  function ready() {
    schemaReady ??= pool.query(SCHEMA).catch((error) => {
      schemaReady = null; // try again on the next request
      throw error;
    });
    return schemaReady;
  }

  return {
    pool,

    // Saves the record, or returns { duplicate: true, existing } without saving
    // if the date is already recorded and the user has not confirmed.
    async save(record, { confirmDuplicate = false } = {}) {
      await ready();
      const client = await pool.connect();
      let failure;
      try {
        await client.query('BEGIN');
        // Two devices saving the same date take turns, so the second is warned.
        await client.query('SELECT pg_advisory_xact_lock(7300002, hashtext($1))', [record.date]);
        const { rows } = await client.query(
          'SELECT count(*)::int AS existing FROM offerings WHERE offering_date = $1::date', [record.date]);
        const { existing } = rows[0];
        const duplicate = existing > 0 && !confirmDuplicate;
        if (!duplicate) {
          const values = [
            record.date, ...BILLS.map((value) => record.bills[value]), record.billsTotal,
            record.chequeCount, record.chequeCents, record.total, record.counter1, record.counter2,
          ];
          await client.query(
            `INSERT INTO offerings (offering_date, ${billColumns.join(', ')}, bills_total_cents,
               cheque_count, cheque_cents, total_cents, counter1, counter2)
             VALUES (${values.map((_, index) => `$${index + 1}`).join(', ')})`, values);
        }
        await client.query('COMMIT');
        return { duplicate, existing };
      } catch (error) {
        failure = error;
        throw error;
      } finally {
        // Passing an error discards the connection, which also rolls back.
        client.release(failure);
      }
    },

    async list() {
      await ready();
      const { rows } = await pool.query(
        `SELECT *, to_char(offering_date, 'YYYY-MM-DD') AS date_text,
           to_char(saved_at AT TIME ZONE 'America/Toronto', 'YYYY-MM-DD HH24:MI:SS') AS saved_text
         FROM offerings ORDER BY offering_date, id`);
      return rows.map((row) => ({
        date: row.date_text,
        savedAt: row.saved_text,
        bills: Object.fromEntries(BILLS.map((value) => [value, row[`bill_${value}`]])),
        // pg returns bigint as text; these are far below the safe integer limit.
        billsTotal: Number(row.bills_total_cents),
        chequeCount: row.cheque_count,
        chequeCents: Number(row.cheque_cents),
        total: Number(row.total_cents),
        counter1: row.counter1,
        counter2: row.counter2,
      }));
    },

    // Records an attempt and returns how many this address has made recently.
    // Kept in the database because Vercel may run several copies of the app.
    async countLoginAttempt(address) {
      await ready();
      await pool.query(`DELETE FROM login_attempts WHERE attempted_at < now() - ${LOGIN_WINDOW}`);
      await pool.query('INSERT INTO login_attempts (address) VALUES ($1)', [address]);
      const { rows } = await pool.query(
        'SELECT count(*)::int AS attempts FROM login_attempts WHERE address = $1', [address]);
      return rows[0].attempts;
    },

    // Light daily activity, so a free Supabase project is less likely to be paused.
    async keepAwake() {
      await ready();
      for (let i = 0; i < 5; i++) await pool.query('SELECT count(*) FROM offerings');
    },

    async clearLoginAttempts(address) {
      await pool.query('DELETE FROM login_attempts WHERE address = $1', [address]);
    },
  };
}

module.exports = { createStore };

import knex from 'knex';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const schema = JSON.parse(readFileSync(new URL('./schema.json', import.meta.url), 'utf8'));

export function openDatabase({ url = process.env.DATABASE_URL, filename = process.env.SQLITE_PATH } = {}) {
    if (url) {
        const protocol = new URL(url).protocol;
        const client = { 'postgres:': 'pg', 'postgresql:': 'pg', 'mysql:': 'mysql2', 'mariadb:': 'mysql2' }[protocol];
        if (!client) throw new Error('DATABASE_URL must point to PostgreSQL or MySQL.');
        return knex({ client, connection: protocol === 'mariadb:' ? url.replace(/^mariadb:/, 'mysql:') : url });
    }

    if (process.env.NODE_ENV === 'production' && !filename) {
        throw new Error('Set DATABASE_URL or an explicit persistent SQLITE_PATH before starting production.');
    }

    if (!filename) {
        filename = resolve('storage/app/medtech.sqlite');
        if (!existsSync(filename) && existsSync('postgres')) {
            mkdirSync(dirname(filename), { recursive: true });
            copyFileSync('postgres', filename);
        }
    }

    if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
    return knex({
        client: 'better-sqlite3',
        connection: { filename },
        useNullAsDefault: true,
        pool: { afterCreate(connection, done) {
            connection.pragma('foreign_keys = ON');
            connection.pragma('busy_timeout = 5000');
            done(null, connection);
        } },
    });
}

export async function migrate(db) {
    for (const [name, definition] of Object.entries(schema)) {
        if (await db.schema.hasTable(name)) continue;
        const { columns, refs, indexes } = definition;
        await db.schema.createTable(name, (table) => {
            const primary = columns.filter((column) => column.pk).sort((a, b) => a.pk - b.pk);
            for (const { name: field, type, required, def } of columns) {
                if (field === 'id' && primary.length === 1 && primary[0].name === field) {
                    table.increments(field);
                    continue;
                }
                const ref = refs.find((reference) => reference.field === field);
                const col = {
                    'tinyint(1)': () => table.boolean(field),
                    integer: () => ref ? table.integer(field).unsigned() : table.integer(field),
                    numeric: () => table.decimal(field, 12, 2),
                    datetime: () => table.timestamp(field),
                    date: () => table.date(field),
                    text: () => table.text(field),
                    varchar: () => table.string(field),
                }[type.toLowerCase()]();
                if (required) col.notNullable();
                if (def === 'CURRENT_TIMESTAMP') col.defaultTo(db.fn.now());
                else if (def !== null) {
                    const literal = def.replace(/^'|'$/g, '');
                    const value = type === 'tinyint(1)' ? literal === '1' : /integer|numeric/i.test(type) ? Number(literal) : literal;
                    col.defaultTo(value);
                }
                if (ref) col.references(ref.targetField).inTable(ref.target).onDelete(ref.onDelete);
            }
            if (primary.length && !(primary.length === 1 && primary[0].name === 'id')) {
                table.primary(primary.map((column) => column.name));
            }
            for (const index of indexes) {
                if (index.unique) table.unique(index.columns, { indexName: index.name });
                else table.index(index.columns, index.name);
            }
        });
    }

    if (!await db.schema.hasTable('express_sessions')) {
        await db.schema.createTable('express_sessions', (table) => {
            table.string('id', 64).primary();
            table.bigInteger('user_id').index();
            table.text('data').notNullable();
            table.bigInteger('expires_at').notNullable().index();
        });
    } else if (!await db.schema.hasColumn('express_sessions', 'user_id')) {
        await db.schema.alterTable('express_sessions', (table) => table.bigInteger('user_id').index());
    }
    if (!await db.schema.hasTable('express_account_tokens')) {
        await db.schema.createTable('express_account_tokens', (table) => {
            table.string('digest', 64).primary();
            table.bigInteger('user_id').notNullable().index();
            table.string('purpose', 25).notNullable();
            table.bigInteger('expires_at').notNullable();
        });
    }
}

export async function insert(db, table, data) {
    const query = db(table).insert(data);
    if (db.client.config.client === 'mysql2') return (await query)[0];
    return (await query.returning('id'))[0].id;
}

export function jsonValue(value, fallback = {}) {
    if (value == null) return fallback;
    return typeof value === 'string' ? JSON.parse(value) : value;
}

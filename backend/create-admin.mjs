import { existsSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { insert, migrate, openDatabase } from './database.mjs';

if (existsSync('.env.node')) process.loadEnvFile('.env.node');
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.toLowerCase().trim();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('Set BOOTSTRAP_ADMIN_EMAIL and a new password of at least 12 characters (up to 72 UTF-8 bytes).');
}
const db = openDatabase();
try {
    await migrate(db);
    await db.transaction(async (trx) => {
        if (await trx('users').whereRaw('LOWER(email) = ?', [email]).first()) {
            throw new Error('That email already exists. Choose a new bootstrap address; existing administrator accounts retain their database roles.');
        }
        const now = new Date();
        const userId = await insert(trx, 'users', { name: process.env.BOOTSTRAP_ADMIN_NAME || 'Store Administrator',
            email, password: await bcrypt.hash(password, 12), is_staff: true, email_verified_at: now, created_at: now, updated_at: now });
        const criteria = { name: 'super_admin', guard_name: 'web' };
        const role = await trx('roles').where(criteria).first();
        const roleId = role?.id ?? await insert(trx, 'roles', { ...criteria, created_at: now, updated_at: now });
        await trx('model_has_roles').insert({ role_id: roleId, model_id: userId, model_type: 'App\\Models\\User' });
    });
    console.log('Administrator created.');
} finally {
    await db.destroy();
}

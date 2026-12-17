import { createServer } from 'node:http';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { makeApp } from './backend/app.mjs';
import { catalogReader } from './backend/catalog.mjs';
import { migrate, openDatabase } from './backend/database.mjs';

const dev = process.argv.includes('--dev');
if (existsSync('.env.node')) process.loadEnvFile('.env.node');
const deploymentEnv = new URL('./.env', import.meta.url);
if (!dev && existsSync(deploymentEnv)) process.loadEnvFile(deploymentEnv);
process.env.NODE_ENV = dev ? 'development' : 'production';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535.');
const hostname = process.env.BIND_HOST || (dev ? '127.0.0.1' : '0.0.0.0');
const { default: next } = await import('next');
const server = createServer();
const site = next({ dir: resolve('frontend'), dev, webpack: dev, httpServer: server, hostname, port });
const db = openDatabase();
const sockets = new Set();
server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
});

async function closeResources() {
    const results = await Promise.allSettled([site.close(), db.destroy()]);
    for (const result of results) {
        if (result.status === 'rejected') console.error('Server cleanup failed:', result.reason);
    }
}

try {
    await migrate(db);
    // Next.js renderers share this process and can use the same database pool as Express.
    globalThis[Symbol.for('medtech.catalogReader')] = catalogReader(db);
    await site.prepare();
    server.on('request', makeApp(db, site.getRequestHandler()));
    await once(server.listen(port, hostname), 'listening');
    console.log(`MedTech is listening on port ${port}`);
    const cleanup = setInterval(async () => {
        try {
            await db('express_sessions').where('expires_at', '<=', Date.now()).delete();
            await db('express_account_tokens').where('expires_at', '<=', Date.now()).delete();
        } catch (error) {
            console.error('Session cleanup failed:', error.code || error.name);
        }
    }, 30 * 60 * 1000);
    cleanup.unref();
    let stopping = false;
    async function shutdown() {
        if (stopping) return;
        stopping = true;
        clearInterval(cleanup);
        const drained = new Promise((done) => server.close(done));
        // Upgraded connections can keep the dev process alive after Ctrl+C.
        const deadline = setTimeout(() => {
            for (const socket of sockets) socket.destroy();
        }, dev ? 0 : 5000);
        await drained;
        clearTimeout(deadline);
        await closeResources();
        process.exit(0);
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
} catch (error) {
    console.error('MedTech could not start:', error.code || error.name, error.message?.split('\n')[0]);
    await closeResources();
    process.exit(1);
}

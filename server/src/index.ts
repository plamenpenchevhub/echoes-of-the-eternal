import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVER_PORT } from '@echoes/shared';
import { Auth } from './auth/Auth';
import { Database } from './database/Database';
import { Realm } from './game/Realm';
import { attachGateway } from './network/gateway';
import { serveClient } from './network/statics';

const here = dirname(fileURLToPath(import.meta.url)), port = Number(process.env.PORT) || SERVER_PORT, file = process.env.DB_FILE ?? resolve(here, '../data/echoes.db');
const db = new Database(file), realm = new Realm(db), http = createServer(serveClient(resolve(here, '../../client/dist')));
const io = attachGateway(http, db, new Auth(db), realm, (process.env.ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173').split(','));

http.on('error', (e: NodeJS.ErrnoException) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Set PORT to another number.` : e); process.exit(1); });
http.listen(port, () => { realm.start(); console.log(`Echoes of the Eternal server on http://localhost:${port}  (database: ${file})`); });

let closing = false;
const shutdown = () => { if (closing) return; closing = true; realm.stop(); io.disconnectSockets(true); http.close(); setTimeout(() => { db.close(); process.exit(0); }, 150); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

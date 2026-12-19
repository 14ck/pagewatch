// Production entry. Wraps the adapter-node handler so the app works both behind a
// Cloudflare Tunnel (which sends X-Forwarded-Proto: https) and on the LAN over plain http.
//
// adapter-node assumes https whenever PROTOCOL_HEADER is set but the header is missing,
// which would break form actions (CSRF origin check) and cookies on http://<lan-ip>:3000.
// Here a request without the header is treated as http, and TRUST_PROXY=false ignores
// forwarded headers entirely.
import { createServer } from 'node:http';

process.env.PROTOCOL_HEADER = 'x-forwarded-proto';
process.env.HOST_HEADER ??= 'host';

const trustProxy = (process.env.TRUST_PROXY ?? 'true') !== 'false';
const { handler } = await import('./build/handler.js');

const server = createServer((req, res) => {
	const proto = String(req.headers['x-forwarded-proto'] ?? '')
		.split(',')[0]
		.trim();
	if (!trustProxy || (proto !== 'http' && proto !== 'https')) {
		req.headers['x-forwarded-proto'] = 'http';
		if (!trustProxy) delete req.headers['cf-connecting-ip'];
	} else {
		req.headers['x-forwarded-proto'] = proto;
	}
	handler(req, res);
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';
server.listen(port, host, () => console.log(`Pagewatch listening on http://${host}:${port}`));

let stopping = false;
function shutdown(reason) {
	if (stopping) return;
	stopping = true;
	server.close(() => {
		process.emit('sveltekit:shutdown', reason);
		setTimeout(() => process.exit(0), 2000).unref();
	});
	server.closeIdleConnections();
	setTimeout(() => process.exit(0), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

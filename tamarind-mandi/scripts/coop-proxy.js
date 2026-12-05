#!/usr/bin/env node
/**
 * Reverse proxy for Expo web + expo-sqlite WASM.
 * Adds Cross-Origin-Embedder-Policy / Cross-Origin-Opener-Policy and binds 0.0.0.0.
 */
const http = require('http');
const httpProxy = require('http-proxy');

const LISTEN_HOST = process.env.LISTEN_HOST || '0.0.0.0';
const LISTEN_PORT = Number(process.env.LISTEN_PORT || 8080);
const TARGET = process.env.TARGET || 'http://127.0.0.1:8081';

const proxy = httpProxy.createProxyServer({
  target: TARGET,
  ws: true,
  changeOrigin: true,
  xfwd: true,
});

proxy.on('error', (err, _req, res) => {
  console.error('[coop-proxy] upstream error:', err.message);
  if (res && !res.headersSent && typeof res.writeHead === 'function') {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('Bad gateway — Expo Metro not ready');
  }
});

proxy.on('proxyRes', (proxyRes) => {
  proxyRes.headers['cross-origin-embedder-policy'] = 'credentialless';
  proxyRes.headers['cross-origin-opener-policy'] = 'same-origin';
  // Helpful for debugging isolation
  proxyRes.headers['x-tamarind-proxy'] = 'coop-coep';
});

const server = http.createServer((req, res) => {
  proxy.web(req, res);
});

server.on('upgrade', (req, socket, head) => {
  proxy.ws(req, socket, head);
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(
    `[coop-proxy] http://${LISTEN_HOST}:${LISTEN_PORT} → ${TARGET} (COOP/COEP)`
  );
});

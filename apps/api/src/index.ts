import { serve } from '@hono/node-server';

import { createApp } from './app';
import { createGcpBackend, createMemoryBackend } from './backend';
import { loadConfig } from './config';
import { log } from './http/logger';

const config = loadConfig();
const app = createApp({
  config,
  ...(config.gcp ? createGcpBackend(config.gcp) : createMemoryBackend()),
});

serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, (info) => {
  log('INFO', `${config.serviceName} listening`, {
    port: info.port,
    env: config.nodeEnv,
    backend: config.gcp ? 'gcp' : 'memory',
  });
});

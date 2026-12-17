// WARNING: advanced option, for testing purposes only. Never use it in a
// production environment. STORYBOOK_TEST_PRIVATE_KEY is exposed in the
// browser, and anyone who can open the page can use it. If you don't know how
// to use it, don't use it. Use it only in controlled, sandboxed environments.
//
// `pnpm dev:agent`: the real app with one module swapped. Every import of
// `src/wagmi-config.ts` resolves to `src/agent-mode/agent-wagmi-config.ts`,
// whose only connector is a private-key wallet. `pnpm build` uses
// `vite.config.ts`, so `src/agent-mode/` never reaches the production bundle.
//
// Start: `AGENT_SEND_CHAINS=8453 pnpm dev:agent --port 8090 --strictPort`,
// with `STORYBOOK_TEST_PRIVATE_KEY` (`0x` + 64 hex) in `.env`.
// Optional limits and defaults: AGENT_SEND_CHAINS (8453), AGENT_MAX_TXS (40),
// AGENT_MAX_TX_VALUE (0.01), AGENT_MAX_RUN_VALUE (0.1).
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const src = path.join(import.meta.dirname, 'src');
const realConfig = path.join(src, 'wagmi-config.ts');
const agentConfig = path.join(src, 'agent-mode', 'agent-wagmi-config.ts');

const agentMode = (): Plugin => {
  return {
    name: 'agent-mode',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || importer === agentConfig) return null;
      const resolved = await this.resolve(source, importer, options);
      return resolved?.id === realConfig ? agentConfig : null;
    },
    transformIndexHtml: (html) =>
      html.replace('/src/main.tsx', '/src/agent-mode/main.tsx'),
  };
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  // The key and limits carry no VITE_ prefix, so only these defines put them
  // in reach of agent mode. Unset defines to "", which means the default.
  const define = Object.fromEntries(
    [
      'STORYBOOK_TEST_PRIVATE_KEY',
      'AGENT_SEND_CHAINS',
      'AGENT_MAX_TXS',
      'AGENT_MAX_TX_VALUE',
      'AGENT_MAX_RUN_VALUE',
    ].map((name) => [
      `import.meta.env.${name}`,
      JSON.stringify(env[name] ?? ''),
    ]),
  );

  return {
    plugins: [agentMode(), react(), tailwindcss()],
    define: {
      ...define,
      // One per dev server: the spend budget lives under it in
      // sessionStorage, so a reload keeps it and a restart resets it.
      'import.meta.env.AGENT_RUN_ID': JSON.stringify(randomUUID()),
    },
  };
});

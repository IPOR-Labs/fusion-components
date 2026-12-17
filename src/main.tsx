import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WagmiProvider } from 'wagmi';
import { AppShell } from './features/app-shell/app-shell';
import { config } from './wagmi-config';
import './index.css';

// TanStack Query defaults are the read pattern: refetch on window focus, no
// interval polling. Only the claim timer reads opt into an interval.
const queryClient = new QueryClient();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

createRoot(root).render(
  <StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AppShell />
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);

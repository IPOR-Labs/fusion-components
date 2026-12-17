import type { Preview } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { config } from '../src/wagmi-config';
import '../src/index.css';

const queryClient = new QueryClient();

// The app shell renders wagmi hooks, so every story gets the providers.
const preview: Preview = {
  decorators: [
    (Story) => (
      <WagmiProvider config={config}>
        <QueryClientProvider client={queryClient}>
          <Story />
        </QueryClientProvider>
      </WagmiProvider>
    ),
  ],
};

export default preview;

import { parseEther } from 'viem';
import { base, mainnet } from 'viem/chains';
import { describe, expect, it } from 'vitest';
import {
  parseAgentSpendLimits,
  refuseAgentSend,
  refuseOffAllowlistChain,
} from './spend-limits';

describe('parseAgentSpendLimits', () => {
  it('uses the defaults when nothing is set', () => {
    expect(parseAgentSpendLimits({})).toEqual({
      sendChainIds: [8453],
      maxTransactions: 40,
      maxTransactionValue: parseEther('0.01'),
      maxRunValue: parseEther('0.1'),
    });
  });

  it('reads every variable and treats an empty string as unset', () => {
    expect(
      parseAgentSpendLimits({
        AGENT_SEND_CHAINS: ' 1 , 8453 ',
        AGENT_MAX_TXS: '5',
        AGENT_MAX_TX_VALUE: '0.5',
        AGENT_MAX_RUN_VALUE: '',
      }),
    ).toEqual({
      sendChainIds: [1, 8453],
      maxTransactions: 5,
      maxTransactionValue: parseEther('0.5'),
      maxRunValue: parseEther('0.1'),
    });
  });

  it.each([
    ['AGENT_SEND_CHAINS', { AGENT_SEND_CHAINS: 'base' }],
    ['AGENT_SEND_CHAINS', { AGENT_SEND_CHAINS: '8453,' }],
    ['AGENT_MAX_TXS', { AGENT_MAX_TXS: '2.5' }],
    ['AGENT_MAX_TX_VALUE', { AGENT_MAX_TX_VALUE: '0.01 ETH' }],
    ['AGENT_MAX_RUN_VALUE', { AGENT_MAX_RUN_VALUE: '1e18' }],
  ])('rejects a malformed %s and names it', (variable, raw) => {
    expect(() => parseAgentSpendLimits(raw)).toThrow(
      new RegExp(`\\[agent-mode\\] ${variable}`),
    );
  });
});

describe('refuseAgentSend', () => {
  const limits = parseAgentSpendLimits({
    AGENT_MAX_TXS: '3',
    AGENT_MAX_TX_VALUE: '0.01',
    AGENT_MAX_RUN_VALUE: '0.02',
  });
  const nothingSpent = { transactionCount: 0, valueSent: 0n };

  it('allows a send inside every limit', () => {
    expect(
      refuseAgentSend({
        chain: base,
        value: parseEther('0.01'),
        limits,
        spent: { transactionCount: 2, valueSent: parseEther('0.01') },
      }),
    ).toBeUndefined();
  });

  it('refuses a send over the transaction count', () => {
    expect(
      refuseAgentSend({
        chain: base,
        value: 0n,
        limits,
        spent: { transactionCount: 3, valueSent: 0n },
      }),
    ).toMatch(/^\[agent-mode\] .*AGENT_MAX_TXS/);
  });

  it('refuses a transaction over the per-transaction value', () => {
    expect(
      refuseAgentSend({
        chain: base,
        value: parseEther('0.011'),
        limits,
        spent: nothingSpent,
      }),
    ).toMatch(/^\[agent-mode\] .*AGENT_MAX_TX_VALUE/);
  });

  it('refuses a send over the run value', () => {
    expect(
      refuseAgentSend({
        chain: base,
        value: parseEther('0.01'),
        limits,
        spent: { transactionCount: 1, valueSent: parseEther('0.015') },
      }),
    ).toMatch(/^\[agent-mode\] .*AGENT_MAX_RUN_VALUE/);
  });

  it('refuses a send on a chain outside AGENT_SEND_CHAINS', () => {
    expect(
      refuseAgentSend({
        chain: mainnet,
        value: 0n,
        limits,
        spent: nothingSpent,
      }),
    ).toMatch(
      /^\[agent-mode\] refusing to send on Ethereum.*AGENT_SEND_CHAINS/,
    );
  });
});

describe('refuseOffAllowlistChain', () => {
  const limits = parseAgentSpendLimits({});

  it('allows signing on an allowed chain and refuses elsewhere', () => {
    expect(
      refuseOffAllowlistChain({ chain: base, action: 'sign', limits }),
    ).toBeUndefined();
    expect(
      refuseOffAllowlistChain({ chain: mainnet, action: 'sign', limits }),
    ).toMatch(/^\[agent-mode\] refusing to sign/);
  });
});

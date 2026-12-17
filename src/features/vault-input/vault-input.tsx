import { SUPPORTED_CHAINS } from '../../wagmi-config';
import type { VaultQuery } from './parse-vault-query';

/** A plain GET form: submitting it puts `?chain=<id>&vault=<address>` in the
 *  URL and reloads, so a reload or a shared link opens the same vault. */
export const VaultInput = (props: { query: VaultQuery }) => {
  const params = new URLSearchParams(window.location.search);

  return (
    <form method="get" aria-labelledby="vault-input-heading">
      <fieldset className="flex flex-col gap-3">
        <legend id="vault-input-heading" className="mb-2 font-medium">
          Vault
        </legend>
        <label className="flex flex-col gap-1 text-sm">
          Chain
          <select
            name="chain"
            defaultValue={params.get('chain') ?? String(SUPPORTED_CHAINS[0].id)}
            className="rounded border border-border bg-surface px-3 py-2"
          >
            {SUPPORTED_CHAINS.map((chain) => (
              <option key={chain.id} value={chain.id}>
                {chain.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Vault address
          <input
            name="vault"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="0x…"
            defaultValue={params.get('vault') ?? ''}
            className="rounded border border-border bg-surface px-3 py-2 font-mono"
          />
        </label>
        {props.query.status === 'invalid' && (
          <p role="alert" className="text-sm text-danger">
            {props.query.message}
          </p>
        )}
        <button
          type="submit"
          className="self-start rounded bg-accent px-4 py-2 text-accent-text"
        >
          Open vault
        </button>
      </fieldset>
    </form>
  );
};

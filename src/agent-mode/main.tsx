// Agent mode's entry, swapped in for `src/main.tsx` by `vite.agent.config.ts`.
// A bad key or limit throws while the app's modules evaluate; the message is
// rendered so an agent can read it, and `window.__agent` stays unset.
import('../main').catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = '';
    const alert = document.createElement('pre');
    alert.setAttribute('role', 'alert');
    alert.textContent = message;
    root.append(alert);
  }
});

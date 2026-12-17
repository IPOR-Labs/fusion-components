import { type GateReason, gateMessage } from './gates';

const formatTime = (unixSeconds: bigint) =>
  new Date(Number(unixSeconds) * 1000).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/** Why an action is blocked, as plain text. Renders nothing when it is open.
 *  Pass `id` to point the blocked button's `aria-describedby` at it. */
export const GateNotice = ({
  reason,
  id,
}: {
  reason: GateReason | null;
  id?: string;
}) => {
  if (!reason) return null;
  return (
    <p id={id} role="note" className="text-sm text-danger">
      {gateMessage(reason, formatTime)}
    </p>
  );
};

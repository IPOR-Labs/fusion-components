export const SwitchChainView = (props: {
  chainName: string;
  switching: boolean;
  onSwitch: () => void;
}) => {
  return (
    <button
      type="button"
      className="rounded-md border border-border px-4 py-2 text-sm"
      disabled={props.switching}
      onClick={props.onSwitch}
    >
      {props.switching ? 'Switching…' : `Switch to ${props.chainName}`}
    </button>
  );
};

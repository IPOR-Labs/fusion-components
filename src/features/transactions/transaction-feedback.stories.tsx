import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import {
	BaseError,
	ContractFunctionRevertedError,
	encodeErrorResult,
	type Hex,
	HttpRequestError,
	UserRejectedRequestError,
} from "viem";
import { fusionErrorsAbi } from "../../abi/errors.abi";
import { decodeTxError } from "../errors/decode-tx-error";
import { TransactionFeedback } from "./transaction-feedback";

const HASH =
	"0xabc0000000000000000000000000000000000000000000000000000000000001";
const UNITS = { assetDecimals: 6, assetSymbol: "USDC", shareDecimals: 8 };

// Each error story runs a real viem error through the decoder.
function reverted(data: Hex) {
	return new BaseError("The contract function reverted.", {
		cause: new ContractFunctionRevertedError({
			abi: fusionErrorsAbi,
			data,
			functionName: "redeem",
		}),
	});
}

function errorState(error: unknown) {
	return { status: "error" as const, message: decodeTxError(error, UNITS) };
}

const meta = {
	title: "Transactions/Feedback",
	component: TransactionFeedback,
} satisfies Meta<typeof TransactionFeedback>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Simulating: Story = {
	args: { state: { status: "pending", step: "simulate" } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent(
			"Checking the transaction…",
		);
	},
};

export const InWallet: Story = {
	args: { state: { status: "pending", step: "wallet" } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent(
			"Confirm in your wallet…",
		);
	},
};

export const WaitingForReceipt: Story = {
	args: { state: { status: "pending", step: "receipt" } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent(
			"Waiting for confirmation…",
		);
	},
};

export const Confirmed: Story = {
	args: { state: { status: "success", hash: HASH, safe: false } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent(
			`Transaction confirmed. ${HASH}`,
		);
	},
};

export const SubmittedToSafe: Story = {
	args: { state: { status: "success", hash: HASH, safe: true } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("status")).toHaveTextContent(
			"Submitted to your Safe.",
		);
	},
};

export const RejectedInWallet: Story = {
	args: {
		state: errorState(
			new BaseError("Request failed.", {
				cause: new UserRejectedRequestError(new Error("User denied")),
			}),
		),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"Rejected in wallet",
		);
	},
};

export const NetworkProblem: Story = {
	args: {
		state: errorState(
			new BaseError("Request failed.", {
				cause: new HttpRequestError({
					url: "https://rpc.example",
					status: 503,
				}),
			}),
		),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"Network problem, retry",
		);
	},
};

/** Access group: lock, whitelist, closed, pause and pre-hook blocks. */
export const AccountLocked: Story = {
	args: {
		state: errorState(
			reverted(
				encodeErrorResult({
					abi: fusionErrorsAbi,
					errorName: "AccountIsLocked",
					args: [1_767_225_600n],
				}),
			),
		),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"Your shares are locked until",
		);
	},
};

/** Limit group: supply cap, max deposit, max withdraw, zero amounts. */
export const SupplyCap: Story = {
	args: {
		state: errorState(
			reverted(
				encodeErrorResult({
					abi: fusionErrorsAbi,
					errorName: "ERC20ExceededCap",
					args: [2n * 10n ** 8n, 10n ** 8n],
				}),
			),
		),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"This deposit would pass the vault's supply cap of 1 shares.",
		);
	},
};

/** Withdraw request group: claim, request cap and released request errors. */
export const ClaimNotReleased: Story = {
	args: {
		state: errorState(
			reverted(
				encodeErrorResult({
					abi: fusionErrorsAbi,
					errorName: "WithdrawManagerInvalidSharesToRelease",
					args: [1n],
				}),
			),
		),
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"This request cannot be claimed now",
		);
	},
};

export const UnknownError: Story = {
	args: { state: errorState(reverted("0xdeadbeef")) },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"Transaction would fail (error 0xdeadbeef).",
		);
	},
};

export const MarkupStaysText: Story = {
	args: {
		state: { status: "error", message: "<img src=x onerror=alert(1)>" },
	},
	play: async ({ canvas, canvasElement }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"<img src=x onerror=alert(1)>",
		);
		await expect(canvasElement.querySelector("img")).toBeNull();
	},
};

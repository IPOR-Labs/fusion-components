import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { VaultInput } from "./vault-input";

const meta = {
	title: "Vault input",
	component: VaultInput,
} satisfies Meta<typeof VaultInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
	args: { query: { status: "empty" } },
	play: async ({ canvas }) => {
		await expect(canvas.getByLabelText("Vault address")).toBeVisible();
		await expect(canvas.queryByRole("alert")).toBeNull();
	},
};

export const InvalidAddress: Story = {
	args: {
		query: { status: "invalid", message: "0x1234 is not a valid address." },
	},
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"0x1234 is not a valid address.",
		);
	},
};

export const UnsupportedChain: Story = {
	args: { query: { status: "invalid", message: "Chain 56 is not supported." } },
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("alert")).toHaveTextContent(
			"Chain 56 is not supported.",
		);
	},
};

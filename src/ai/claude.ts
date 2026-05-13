import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-4-7";

export function createAnthropic(apiKey: string): Anthropic {
  return new Anthropic({ apiKey });
}

export async function complete(
  client: Anthropic,
  args: { system: string; user: string; maxTokens?: number },
): Promise<string> {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: args.maxTokens ?? 4096,
    system: args.system,
    messages: [{ role: "user", content: args.user }],
  });
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

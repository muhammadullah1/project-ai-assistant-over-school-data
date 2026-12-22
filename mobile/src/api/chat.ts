export interface ChatReply {
  roster?: { question: string; page: number; pages: number; detailed: boolean };
  answer: string;
  interpretedAs?: string;
  suggestion?: string;
  sources: string[];
}

function sourceLabel(source: unknown): string {
  if (source && typeof source === "object") {
    if (
      "label" in source &&
      typeof source.label === "string" &&
      source.label.trim()
    )
      return source.label.trim();
    if (
      "name" in source &&
      typeof source.name === "string" &&
      source.name.trim()
    )
      return source.name.trim();
  }
  return "Record";
}

export async function requestAnswer(
  url: string,
  question: string,
  signal: AbortSignal,
  roster?: ChatReply["roster"],
): Promise<ChatReply> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, roster }),
    signal,
  });
  if (!response.ok) throw new Error(`Chat request failed (${response.status})`);
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== "object" ||
    !("answer" in data) ||
    typeof data.answer !== "string" ||
    !data.answer.trim()
  ) {
    throw new Error("Missing answer");
  }
  return {
    roster: "roster" in data ? (data.roster as ChatReply["roster"]) : undefined,
    answer: data.answer.trim(),
    interpretedAs:
      "interpretedAs" in data && typeof data.interpretedAs === "string"
        ? data.interpretedAs
        : undefined,
    suggestion:
      "suggestion" in data && typeof data.suggestion === "string"
        ? data.suggestion
        : undefined,
    sources:
      "sources" in data && Array.isArray(data.sources)
        ? data.sources.map(sourceLabel)
        : [],
  };
}

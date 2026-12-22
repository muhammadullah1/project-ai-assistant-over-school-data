import { fetch } from "expo/fetch";
import { streamAnswer, type Progress } from "../../shared/streamAnswer";
import { chatUrl } from "../config/assistant";
export interface ChatReply {
  roster?: { question: string; page: number; pages: number; detailed: boolean };
  answer: string;
  previous?: string;
  engine?: string;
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
  question: string,
  signal: AbortSignal,
  update: (progress: Progress) => void,
  last?: ChatReply,
): Promise<ChatReply> {
  const reply = await streamAnswer(
    question,
    signal,
    update,
    last?.roster,
    last?.previous,
    chatUrl,
    fetch,
  );
  return { ...reply, sources: (reply.sources || []).map(sourceLabel) };
}

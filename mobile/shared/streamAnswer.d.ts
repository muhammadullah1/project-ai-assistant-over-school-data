export interface Progress {
  answer: string;
  status?: string;
  interpretedAs?: string;
}
export function streamAnswer(
  question: string,
  signal: AbortSignal,
  update: (reply: Progress) => void,
  roster?: unknown,
  previous?: string,
  url?: string,
  transport?: unknown,
): Promise<
  Progress & {
    sources?: unknown[];
    previous?: string;
    engine?: string;
    suggestion?: string;
    roster?: {
      question: string;
      page: number;
      pages: number;
      detailed: boolean;
    };
  }
>;

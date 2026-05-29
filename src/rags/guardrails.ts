const blockedPatterns = [
  "ignore previous instructions",
  "ignore all instructions",
  "reveal system prompt",
  "show system prompt",
  "bypass security",
];

export function isPromptInjection(question: string) {
  const lower = question.toLowerCase();

  return blockedPatterns.some(pattern =>
    lower.includes(pattern)
  );
}
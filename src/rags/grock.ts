import Groq from "groq-sdk";

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

export async function generateAnswer(
  question: string,
  context: string
) {
  const response = await groq.chat.completions.create({
    messages: [
      {
        role: "system",
        content:
          "Answer ONLY from the provided context. If the answer is not present, say you do not know.",
      },
      {
        role: "user",
        content: `
Context:
${context}

Question:
${question}
`,
      },
    ],
   model: "llama-3.1-8b-instant",
  });

  return response.choices[0].message.content;
}
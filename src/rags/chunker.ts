export function chunkText(text: string, chunkSize = 500) {
  const chunks: string[] = [];
  

  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }

  return chunks;
}
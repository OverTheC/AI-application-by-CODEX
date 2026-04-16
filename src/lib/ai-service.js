const Anthropic = require('@anthropic-ai/sdk');

function createClient(apiKey) {
  return new Anthropic({ apiKey });
}

async function askAI(question, documentContexts, apiKey) {
  try {
    const client = createClient(apiKey);

    const contextBlock = documentContexts
      .map((doc) => `<document name="${doc.name}">\n${doc.text.slice(0, 50000)}\n</document>`)
      .join('\n\n');

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: `You are a helpful AI assistant that answers questions based on the provided documents.
Answer in the same language as the user's question.
If the answer is not found in the documents, say so clearly.
Always cite which document the information comes from when possible.`,
      messages: [
        {
          role: 'user',
          content: `Here are the documents for context:\n\n${contextBlock}\n\nQuestion: ${question}`,
        },
      ],
    });

    return { result: response.content[0].text };
  } catch (err) {
    return { error: err.message };
  }
}

async function summarizeDocument(doc, apiKey) {
  try {
    const client = createClient(apiKey);

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: `You are a document summarization expert.
Provide a clear, structured summary of the given document.
Answer in the same language as the document content.
Include: key points, main themes, and important details.`,
      messages: [
        {
          role: 'user',
          content: `Please summarize this document:\n\nTitle: ${doc.name}\n\n${doc.text.slice(0, 80000)}`,
        },
      ],
    });

    return { result: response.content[0].text };
  } catch (err) {
    return { error: err.message };
  }
}

async function analyzeDocument(doc, apiKey) {
  try {
    const client = createClient(apiKey);

    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: `You are a document analysis expert.
Provide a thorough analysis of the given document including:
- Document type and structure
- Key information and data points
- Patterns and insights
- Potential issues or notable observations
Answer in the same language as the document content.`,
      messages: [
        {
          role: 'user',
          content: `Please analyze this document:\n\nTitle: ${doc.name}\n\n${doc.text.slice(0, 80000)}`,
        },
      ],
    });

    return { result: response.content[0].text };
  } catch (err) {
    return { error: err.message };
  }
}

module.exports = { askAI, summarizeDocument, analyzeDocument };

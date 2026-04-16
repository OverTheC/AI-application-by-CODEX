/**
 * Search across all imported documents for matching text.
 * Returns ranked results with surrounding context.
 */
function searchDocuments(query, documents) {
  if (!query || !query.trim()) return [];

  const normalizedQuery = query.toLowerCase().trim();
  const queryTerms = normalizedQuery.split(/\s+/);
  const results = [];

  for (const doc of documents) {
    const text = doc.text || '';
    const lowerText = text.toLowerCase();

    // Check if document contains query terms
    const termMatches = queryTerms.filter((term) => lowerText.includes(term));
    if (termMatches.length === 0) continue;

    // Find all match positions and extract context snippets
    const snippets = [];
    const contextRadius = 100; // characters around match

    for (const term of termMatches) {
      let searchFrom = 0;
      let found = 0;
      while (found < 5) { // max 5 snippets per term per doc
        const idx = lowerText.indexOf(term, searchFrom);
        if (idx === -1) break;

        const start = Math.max(0, idx - contextRadius);
        const end = Math.min(text.length, idx + term.length + contextRadius);
        let snippet = text.slice(start, end).replace(/\n+/g, ' ').trim();
        if (start > 0) snippet = '...' + snippet;
        if (end < text.length) snippet = snippet + '...';

        snippets.push({ snippet, position: idx, term });
        searchFrom = idx + term.length;
        found++;
      }
    }

    // Calculate relevance score
    const exactMatch = lowerText.includes(normalizedQuery) ? 10 : 0;
    const termCoverage = termMatches.length / queryTerms.length;
    const frequency = (lowerText.match(new RegExp(escapeRegExp(normalizedQuery), 'g')) || []).length;
    const score = exactMatch + termCoverage * 5 + Math.min(frequency, 10);

    results.push({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      score,
      matchCount: snippets.length,
      snippets: snippets.slice(0, 5),
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { searchDocuments };

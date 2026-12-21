// Named ES module exports for module consumers. The classic pages share the same
// implementation via KwathaQuotes so the catalog also works from local files.
import "./quotes-365.js";
export const { QUOTES_365, getDayOfYear365, getDailyQuote, getQuoteByDay } = globalThis.KwathaQuotes;

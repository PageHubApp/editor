/**
 * Inline script for a page that loads no runtime (it uses none of its attributes) on a site open to AI agents
 * (`<html data-ph-agent>`): only a browser with a model context (WebMCP) fetches the `agent` chunk, so every other
 * visitor pays nothing. A page that does load the runtime gets the same chunk through `core.ts` instead.
 */
export function agentLoader(chunkUrl: string): string {
  const url = JSON.stringify(chunkUrl).replace(/</g, "\\u003c");
  return `(function(u){var d=document;if(d.modelContext||navigator.modelContext)import(u).then(function(m){m.mount(d.documentElement)}).catch(function(){})})(${url})`;
}

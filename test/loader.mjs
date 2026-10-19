// Maps the "@/..." TypeScript path alias (from tsconfig.json) to ./src for the
// Node test runner, which does not read tsconfig paths.
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const rest = specifier.slice(2);
    const withExt = /\.[cm]?[jt]s$/.test(rest) ? rest : `${rest}.ts`;
    return {
      url: new URL(`../src/${withExt}`, import.meta.url).href,
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}

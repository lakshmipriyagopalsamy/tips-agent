// Planner and implementer models. A plan suggests a tier per slice; config maps tiers to each tool's model names.
// TIPS never picks a model silently: the person running the slice can always use another one.

export const TIERS = ['light', 'standard', 'strong'];

// Only Claude Code has stable short names (aliases that follow the latest version). Other tools' model names
// change often, so teams fill those in; until then TIPS says which tier to pick and the person chooses.
export const DEFAULT_MODELS = {
  planner: 'strong',
  claude: { light: 'haiku', standard: 'sonnet', strong: 'opus' },
};

export const MODEL_TOOLS = ['claude', 'copilot', 'codex', 'cursor', 'gemini', 'windsurf', 'agents-md', 'generic'];

// Model names end up in frontmatter and in commands people paste, so quotes, backticks, $ and newlines are refused.
export const MODEL_NAME = /^[\w][\w .:/()[\]@+-]*$/;

export function modelsOf(data) {
  const m = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const out = { ...DEFAULT_MODELS, ...m };
  out.planner = TIERS.includes(m.planner) ? m.planner : DEFAULT_MODELS.planner;
  out.claude = { ...DEFAULT_MODELS.claude, ...(m.claude || {}) };
  return out;
}

// The tool's model name for a tier, or null when the team hasn't mapped it.
export function modelFor(models, tool, tier) {
  const v = models?.[tool]?.[tier];
  return typeof v === 'string' && MODEL_NAME.test(v) ? v : null;
}

// "standard — small, well covered by tests" → { tier, reason }. tier is null when the first word isn't a tier.
export function parseModelField(v) {
  if (!v) return null;
  const m = v.replace(/[`*]/g, '').trim().match(/^([A-Za-z]+)\b\s*(?:[-–—:(]+\s*)?(.*?)\)?$/);
  const tier = m && TIERS.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : null;
  return { tier, reason: tier ? m[2].trim() : '', raw: v };
}

export const shellArg = (s) => (/^[\w./:@+-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

// How to start the implementer in each tool. Each returns lines for the person; `command` is set when one shell command does it.
// It is always a session of its own, never a subagent: the approval gates need to talk to the person.
export const LAUNCH = {
  claude: ({ slug, n, model }) => ({
    command: `claude --agent tips-implementer${model ? ` --model ${shellArg(model)}` : ''} ${shellArg(`Build slice ${n} of ${slug}`)}`,
    steps: [],
  }),
  copilot: ({ slug, n, model, tier }) => ({
    steps: ['Open a new chat in VS Code', 'Pick the "tips-implementer" agent', pick(model, tier), `Send: Build slice ${n} of ${slug}`],
  }),
  codex: ({ slug, n, model, tier }) => ({
    command: `codex${model ? ` --model ${shellArg(model)}` : ''} ${shellArg(`tips implement ${slug} ${n}`)}`,
    steps: model ? [] : [pick(model, tier)],
  }),
  cursor: ({ slug, n, model, tier }) => ({ steps: ['Open a new Agent chat', pick(model, tier), `Send: /tips-implement ${slug} ${n}`] }),
  gemini: ({ slug, n, model, tier }) => ({
    steps: [model ? `Run: gemini --model ${shellArg(model)}` : `Run: gemini  (${pick(model, tier).toLowerCase()})`, `Send: /tips:implement ${slug} ${n}`],
  }),
  windsurf: ({ slug, n, model, tier }) => ({ steps: ['Open a new Cascade chat', pick(model, tier), `Send: /tips-implement ${slug} ${n}`] }),
  'agents-md': ({ slug, n, model, tier }) => ({ steps: ['Open a new session in your tool', pick(model, tier), `Send: tips implement ${slug} ${n}`] }),
  generic: ({ prompt, model, tier }) => ({
    steps: ['Open a new chat', pick(model, tier), `Paste ${prompt} and the files it names`, 'Apply the result, commit it and open the PR yourself (a chat cannot)'],
  }),
};
function pick(model, tier) {
  if (model) return `Choose the model: ${model}`;
  return tier ? `Choose a ${tier} model` : 'Choose a model';
}

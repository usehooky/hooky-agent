/**
 * The `hooky` command: Hooky's MCP tools from a terminal.
 *
 * A thin client. Every command is one call to a tool at /api/mcp, the same
 * tools Claude and ChatGPT use, so there is one behaviour to keep right.
 * What this file adds is the short command, the short answer and, when
 * something is wrong, what to try next. No dependencies: Node 18 or later.
 */

import { login, saved, forget, fresh } from "./auth.mjs";

export const VERSION = "0.1.0";
export const DEFAULT_URL = "https://usehooky.com";

/** Something the person or their agent can act on: what happened, then what to try. */
export class CliError extends Error {
  constructor(message, next = "") {
    super(message);
    this.next = next;
  }
}

const HELP = `hooky ${VERSION} — TikTok marketing for your app, from the terminal

Sign in
  hooky auth:login            open the browser and approve (or: --key hk_...)
  hooky auth:logout           forget the sign-in on this machine

The daily loop
  hooky status                your app, plan, TikTok connection, posts in progress
  hooky trends                what is working in your niche right now
  hooky ideas                 hooks written from your own results
  hooky generate "<hook>"     make a post with this hook (add --video for a video)
  hooky posts [id]            recent posts and where each stands
  hooky post <id>             send a finished post to your TikTok inbox as a draft
  hooky results               views and revenue, post by post
  hooky run                   run the whole loop now: trends, make, send
  hooky schedule              the daily run: on or off, and how each step went
  hooky schedule --daily      turn the daily run on (--daily off to stop it)
  hooky schedule --posts 7    posts a week

More
  hooky hold <id>             keep a post from being sent (--release to let it go)
  hooky connect [tiktok|revenue]   where to connect an account
  hooky ask "<anything>"      hand a request to Hooky's own agent

Every command takes --json for the full answer as JSON.
HOOKY_API_KEY (a key from Settings in Hooky) signs in without a browser.`;

/** Tool names in the server's advice, said as the commands a terminal has. */
const AS_COMMANDS = {
  list_posts: "hooky posts",
  show_post: "hooky posts <id>",
  get_status: "hooky status",
  get_trends: "hooky trends",
  get_schedule: "hooky schedule",
  set_schedule: "hooky schedule --daily",
  get_hook_ideas: "hooky ideas",
  get_results: "hooky results",
  start_post: "hooky generate",
  send_post: "hooky post <id>",
  hold_post: "hooky hold <id>",
  run_loop: "hooky run",
  connect_account: "hooky connect",
  ask_hooky: "hooky ask",
};
export const inCommands = (text) =>
  String(text)
    .replace(/\bCall set_schedule with on: true\b/g, "Run `hooky schedule --daily`")
    .replace(/\b[Cc]all (again|it again)\b/g, "run the command again")
    .replace(new RegExp(`\\b[Cc]all (${Object.keys(AS_COMMANDS).join("|")})\\b`, "g"), (_, tool) => `run \`${AS_COMMANDS[tool]}\``)
    .replace(new RegExp(`\\b(${Object.keys(AS_COMMANDS).join("|")})\\b`, "g"), (_, tool) => `\`${AS_COMMANDS[tool]}\``);

/** `--name value`, `--name=value` and bare flags, apart from the words. */
export function parse(argv, valued = []) {
  const words = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      words.push(arg);
      continue;
    }
    const [name, inline] = arg.slice(2).split(/=(.*)/s);
    if (inline !== undefined) flags[name] = inline;
    else if (valued.includes(name) && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) flags[name] = argv[(i += 1)];
    else flags[name] = true;
  }
  return { words, flags };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const postId = (value, command) => {
  if (!value || !UUID.test(value)) throw new CliError(`${command} needs a post's id.`, "Run `hooky posts` to see the ids.");
  return value;
};

/** One call to one tool. Answers with the tool's typed data, or throws what went wrong and what to try. */
export async function callTool(io, name, args = {}) {
  const send = async (token) => {
    try {
      return await io.fetch(`${io.url}/api/mcp`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
        signal: AbortSignal.timeout(280_000),
      });
    } catch (error) {
      const slow = error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new CliError(slow ? "Hooky took too long to answer." : `Could not reach Hooky at ${io.url}.`, slow ? "Run `hooky posts` or `hooky schedule` to see whether it went through before trying again." : "Check the connection and run the command again.");
    }
  };

  let token = await fresh(io);
  if (!token) throw new CliError("Not signed in.", "Run `hooky auth:login`, or set HOOKY_API_KEY to a key from Settings in Hooky.");
  let response = await send(token);
  if (response.status === 401 && !io.env.HOOKY_API_KEY) {
    // The token may have been replaced by another run; one more try with a new one.
    token = await fresh(io, { force: true });
    if (token) response = await send(token);
  }
  if (response.status === 401) throw new CliError("Hooky did not accept the sign-in.", io.env.HOOKY_API_KEY ? "Check HOOKY_API_KEY, or make a new key in Hooky under Settings." : "Run `hooky auth:login` again.");
  if (response.status === 429) throw new CliError("Too many calls to Hooky in a minute. Nothing was done.", `Wait ${response.headers.get("retry-after") ?? "60"} seconds, then run the command again.`);

  const body = await response.json().catch(() => null);
  if (!body || (!response.ok && !body.error)) throw new CliError(`Hooky answered ${response.status}.`, "Run the command again in a minute. Nothing is made twice by repeating a command.");
  if (body.error) throw new CliError(String(body.error.message ?? "Hooky refused the call."), "Run `hooky --help` for the commands. If this command is new, update with `npm i -g usehooky`.");
  const result = body.result ?? {};
  const text = (result.content ?? []).map((block) => (block.type === "text" ? block.text : "")).join("\n").trim();
  if (result.isError) {
    const problem = result.structuredContent?.error;
    throw new CliError(problem?.message ?? (text || "Hooky could not do that."), inCommands(problem?.next ?? ""));
  }
  return { data: result.structuredContent ?? null, text };
}

// --- answers, in a few lines ------------------------------------------------

const day = (iso) => (typeof iso === "string" ? iso.slice(0, 10) : "—");
const when = (iso) => (typeof iso === "string" ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : "—");
const count = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "—");
const short = (text, most = 70) => (String(text ?? "").length > most ? `${String(text).slice(0, most - 1)}…` : String(text ?? ""));

const show = {
  status(d) {
    const lines = [`${d.app?.name ?? "Your app"} — ${d.plan?.active ? `${d.plan.name} plan` : "no active plan"}, ${d.plan?.posts?.used ?? 0} of ${d.plan?.posts?.limit ?? 0} posts used${d.plan?.resetsOn ? ` (resets ${day(d.plan.resetsOn)})` : ""}`];
    lines.push(d.tiktok?.connected ? `TikTok: @${d.tiktok.handle}${d.tiktok.needsReconnect ? " — needs reconnecting: run `hooky connect`" : " connected"}` : "TikTok: not connected — run `hooky connect`");
    lines.push(`In progress: ${d.postsInProgress?.length ?? 0}   Drafts waiting in TikTok: ${d.draftsWaitingToBePublished?.length ?? 0}`);
    for (const p of d.postsInProgress ?? []) lines.push(`  ${p.id}  ${p.status}  ${short(p.hook, 50)}${p.problem ? `  (${short(p.problem, 60)})` : ""}`);
    return lines;
  },
  trends(d) {
    const lines = (d.trends ?? []).flatMap((t, i) => [`${i + 1}. ${t.opening}`, `   ${count(t.views)} views, ${t.timesUsual}x the account's usual ${count(t.usualViews)} · ${t.format} · ${t.onScreen} · ${day(t.postedAt)}`, `   ${t.url}`]);
    if (lines.length === 0) lines.push("No trends yet.");
    lines.push("", `${d.readAt ? `Read ${day(d.readAt)}. ` : ""}${d.nextReadAt ? `Next read ${day(d.nextReadAt)}. ` : ""}${inCommands(d.message ?? "")}`.trim());
    return lines;
  },
  ideas(d) {
    const lines = (d.ideas ?? []).flatMap((idea, i) => [`${i + 1}. ${idea.hook}`, `   ${idea.format} · ${idea.reason}`]);
    return lines.length > 0 ? [...lines, "", 'Make one with: hooky generate "<hook>"'] : ["No ideas right now."];
  },
  posts(d) {
    const list = d.posts ?? [];
    if (list.length === 0) return ['No posts yet. Make one with: hooky generate "<hook>"'];
    const lines = list.flatMap((p) => [`${p.id}  ${p.kind}  ${p.state}${p.held ? " (held)" : ""}`, `   ${short(p.hook)}${p.problem ? `\n   problem: ${short(p.problem, 100)}` : ""}${p.tiktokUrl ? `\n   ${p.tiktokUrl}` : ""}`]);
    if (typeof d.total === "number" && d.total > list.length) lines.push("", `${list.length} of ${d.total}. See more with --limit.`);
    return lines;
  },
  post(d) {
    const p = (d.posts ?? [])[0];
    if (!p) return ["That post was not found."];
    const lines = [`${p.id}  ${p.kind}  ${p.state}${p.held ? " (held)" : ""}`, `Hook: ${p.hook}`, `Caption: ${p.caption}`];
    if (p.problem) lines.push(`Problem: ${p.problem}`);
    if (p.videoUrl) lines.push(`Video: ${p.videoUrl}`);
    p.slides?.forEach((slide, i) => lines.push(`Slide ${i + 1}: ${short(slide.text, 60)}${slide.url ? `  ${slide.url}` : ""}`));
    if (p.tiktokUrl) lines.push(`On TikTok: ${p.tiktokUrl}`);
    if (p.canSend) lines.push("", `Send it to your TikTok inbox with: hooky post ${p.id}`);
    return lines;
  },
  results(d) {
    const week = d.lastWeek ?? {};
    const lines = [`Last 7 days: ${count(week.totals?.views)} views from ${week.totals?.published ?? 0} posts (the 7 before: ${count(week.previous?.views)})${week.provider ? `, revenue ${week.totals?.revenue}` : ""}`, `Usual views for this account: ${count(d.usualViewsForThisAccount)} · numbers read ${when(d.numbersReadAt)}`];
    for (const p of (d.posts ?? []).slice(0, 10)) lines.push(`  ${p.publishedOn}  ${count(p.views)} views${typeof p.timesUsual === "number" ? ` (${p.timesUsual}x usual)` : ""}  ${short(p.hook, 55)}`);
    if ((d.posts ?? []).length === 0) lines.push("No published posts with numbers yet.");
    if (d.numbersCouldNotBeRefreshed) lines.push("Some numbers could not be refreshed just now; these are the last ones read.");
    return lines;
  },
  schedule(d) {
    const lines = [`Daily run: ${d.on ? "on" : "off"} · ${d.postsPerWeek} posts a week · trends read every ${d.trendsReadEveryDays === 1 ? "day" : `${d.trendsReadEveryDays ?? "—"} days`} · ${d.timezone}`];
    for (const step of d.steps ?? []) lines.push(`  ${String(step.step).padEnd(8)} ${step.when} · last: ${step.lastOutcome ? short(inCommands(step.lastOutcome), 60) : "not yet"} · next: ${when(step.nextAt)}`);
    if (!d.on) lines.push("", "Turn it on with: hooky schedule --daily");
    return lines;
  },
  run(d) {
    return [inCommands(d.message ?? "Started."), ...show.schedule(d.schedule ?? {})];
  },
  generate(d) {
    return [inCommands(d.message ?? "Started.")];
  },
  connect(d) {
    return [d.connected ? `${d.name}: connected${d.handle ? ` as @${d.handle}` : ""}.` : `${d.name}: not connected. Open this page to connect it:`, ...(d.connected ? [] : [d.url])];
  },
};

// --- the commands -----------------------------------------------------------

async function tool(io, flags, name, args, shape) {
  const { data, text } = await callTool(io, name, args);
  const lines = data && shape ? shape(data) : [text];
  io.out(flags.json ? JSON.stringify(data ?? { text }, null, 2) : lines.join("\n"));
}

const COMMANDS = {
  status: (io, { flags }) => tool(io, flags, "get_status", {}, show.status),
  trends: (io, { flags }) => tool(io, flags, "get_trends", {}, show.trends),
  ideas: (io, { flags }) => tool(io, flags, "get_hook_ideas", {}, show.ideas),
  results: (io, { flags }) => tool(io, flags, "get_results", {}, show.results),
  run: (io, { flags }) => tool(io, flags, "run_loop", {}, show.run),
  posts(io, { words, flags }) {
    if (words[0]) return tool(io, flags, "show_post", { postIds: [postId(words[0], "hooky posts <id>")] }, show.post);
    const limit = flags.limit === undefined ? 10 : Number(flags.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 30) throw new CliError("--limit is a number from 1 to 30.", "For example: hooky posts --limit 20");
    return tool(io, flags, "list_posts", { limit }, show.posts);
  },
  generate(io, { words, flags }) {
    const hook = words.join(" ").trim();
    if (hook.length < 3 || hook.length > 200) throw new CliError("hooky generate needs the hook, 3 to 200 characters, in quotes.", 'For example: hooky generate "i gave ai $0 and my bedroom". Run `hooky ideas` or `hooky trends` for hooks.');
    return tool(io, flags, "start_post", { hook, format: flags.video ? "video" : "slides" }, show.generate);
  },
  // Sent only when the tool's own answer says so; anything else is said as what stopped it.
  post: (io, { words, flags }) =>
    tool(io, flags, "send_post", { postId: postId(words[0], "hooky post <id>") }, (d) => {
      if (d.result?.sent !== true) throw new CliError(`Not sent. ${d.result?.message ?? "Hooky could not send this post."}`, d.result?.reason === "no_account" || d.result?.reason === "reconnect_needed" ? "Run `hooky connect` to connect TikTok, then send it again." : "Run `hooky posts` to see where the post stands, and `hooky status` for the TikTok connection.");
      const video = (d.posts ?? [])[0]?.kind === "video";
      return [...show.post(d).slice(0, 2), `Sent to your TikTok inbox as a draft${d.result.handle ? ` (@${d.result.handle})` : ""}. Open TikTok, add a sound, ${video ? "paste the caption, " : ""}and publish.`];
    }),
  hold: (io, { words, flags }) =>
    tool(io, flags, "hold_post", { postId: postId(words[0], "hooky hold <id>"), hold: !flags.release }, (d) => {
      if (!flags.release && d.result?.held !== true) throw new CliError(`Not held. ${d.result?.reason ?? "This post can no longer be held."}`, "Run `hooky posts` to see where the post stands.");
      return [...show.post(d).slice(0, 2), flags.release ? "Released." : "Held. Let it go with --release."];
    }),
  schedule(io, { flags }) {
    const change = {};
    if (flags.daily !== undefined) {
      if (![true, "on", "off"].includes(flags.daily)) throw new CliError("--daily is on or off.", "For example: hooky schedule --daily off");
      change.on = flags.daily !== "off";
    }
    if (flags.posts !== undefined) {
      const posts = Number(flags.posts);
      if (!Number.isInteger(posts) || posts < 1 || posts > 21) throw new CliError("--posts is how many posts a week, from 1 to 21.", "For example: hooky schedule --posts 7");
      change.postsPerWeek = posts;
    }
    return Object.keys(change).length > 0 ? tool(io, flags, "set_schedule", change, show.schedule) : tool(io, flags, "get_schedule", {}, show.schedule);
  },
  connect(io, { words, flags }) {
    const service = words[0] ?? "tiktok";
    if (service !== "tiktok" && service !== "revenue") throw new CliError("hooky connect takes tiktok or revenue.", "For example: hooky connect tiktok");
    return tool(io, flags, "connect_account", { service }, show.connect);
  },
  ask(io, { words, flags }) {
    const message = words.join(" ").trim();
    if (!message) throw new CliError("hooky ask needs what you want, in quotes.", 'For example: hooky ask "make the last post shorter"');
    return tool(io, flags, "ask_hooky", { message: message.slice(0, 4000) });
  },
  async "auth:login"(io, { flags }) {
    if (flags.key === true) throw new CliError("--key needs the key.", "For example: hooky auth:login --key hk_... (keys are made in Hooky under Settings)");
    await login(io, { key: typeof flags.key === "string" ? flags.key : undefined, browser: !flags["no-browser"] });
    const { data } = await callTool(io, "get_status", {});
    io.out(`Signed in. ${show.status(data ?? {})[0]}`);
  },
  async "auth:logout"(io) {
    io.out((await forget(io)) ? "Signed out on this machine." : "Not signed in.");
  },
  async "auth:status"(io, { flags }) {
    const kept = await saved(io);
    if (!io.env.HOOKY_API_KEY && !kept) throw new CliError("Not signed in.", "Run `hooky auth:login`, or set HOOKY_API_KEY to a key from Settings in Hooky.");
    return COMMANDS.status(io, { words: [], flags });
  },
};
const ALIASES = { login: "auth:login", logout: "auth:logout", whoami: "auth:status" };
const VALUED = ["limit", "daily", "posts", "key", "url"];

/** Runs one command. Answers with the exit code: 0 done, 1 something to act on. */
export async function main(argv, io) {
  const { words, flags } = parse(argv, VALUED);
  const name = ALIASES[words[0]] ?? words[0];
  if (flags.version) return io.out(VERSION), 0;
  if (!name || flags.help || name === "help") return io.out(HELP), 0;
  const run = COMMANDS[name];
  const url = String(typeof flags.url === "string" ? flags.url : (io.env.HOOKY_URL ?? DEFAULT_URL)).replace(/\/+$/, "");
  try {
    if (!run) throw new CliError(`There is no command "${name}".`, "Run `hooky --help` for the commands.");
    await run({ ...io, url }, { words: words.slice(1), flags });
    return 0;
  } catch (error) {
    const known = error instanceof CliError;
    const message = known ? error.message : `Something went wrong in the hooky command: ${error instanceof Error ? error.message : String(error)}`;
    const next = known ? error.next : "Run the command again. If it keeps happening, update with `npm i -g usehooky`.";
    if (flags.json) io.out(JSON.stringify({ error: { message, next } }, null, 2));
    else io.err(next ? `${message}\nTry: ${next}` : message);
    return 1;
  }
}

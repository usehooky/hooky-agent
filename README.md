# Hooky for AI agents

[Hooky](https://usehooky.com) markets your app on TikTok. It finds short videos that are working in your niche right now, makes AI UGC posts from those patterns, sends them to your TikTok inbox as drafts, and reads the results the next day.

This repository is how an agent runs it. Three ways in, one loop:

| What | Where | For |
| --- | --- | --- |
| Command line | [`cli/`](cli), `npm i -g usehooky` | A terminal, or any agent with a shell |
| Skill | [`plugin/skills/hooky/SKILL.md`](plugin/skills/hooky/SKILL.md) | Claude Code, OpenClaw, Codex and other agents that read skills |
| MCP server | `https://usehooky.com/api/mcp` | Claude, ChatGPT and any MCP client; sign in with OAuth in the browser |

## Quick start

```bash
npm i -g usehooky
```

```bash
hooky auth:login
```

```bash
hooky status
```

`hooky status` says whether you are signed in, what plan you are on and whether TikTok is connected. These only read, so run them freely:

```bash
hooky trends
```

```bash
hooky posts
```

```bash
hooky results
```

These make or send, so run them when you mean to:

| Command | What it does |
| --- | --- |
| `hooky generate "<hook>"` | Makes a post, one from the month's allowance |
| `hooky post <id>` | Sends a finished post to your TikTok inbox as a draft |
| `hooky run` | Runs the whole loop now: makes the day's posts and sends what is ready |
| `hooky schedule --daily` | Turns the daily run on: Hooky then makes and sends posts every day by itself |

`hooky --help` lists every command. Each one takes `--json`, exits with 1 on failure, and prints a `Try:` line that says what to do next.

## Claude Code plugin

```bash
claude plugin marketplace add usehooky/hooky-agent
```

```bash
claude plugin install hooky@hooky
```

The plugin adds the skill and the MCP server. Run `/mcp` to sign in, or let the skill use the `hooky` command. The skill reads freely and asks you before it makes a post, sends one or turns the daily run on.

## Other agents

Copy [`plugin/skills/hooky/`](plugin/skills/hooky) into your agent's skills folder, or connect the MCP server at `https://usehooky.com/api/mcp`.

## What you need

A Hooky account with a plan, and a TikTok account connected to it: https://usehooky.com

Posts are sent to TikTok as drafts. You add a sound and publish in TikTok.

## Licence

MIT

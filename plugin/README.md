# Hooky for AI agents

Hooky markets your app on TikTok: it finds what is working in your niche, makes AI UGC posts from it, sends them to your TikTok inbox as drafts, and reads the results the next day. This folder is how an agent runs it.

| What | Where | For |
| --- | --- | --- |
| Skill | `skills/hooky/SKILL.md` | Any agent that reads skills: Claude Code, OpenClaw, Codex and others. Drives the `hooky` command |
| MCP server | `https://usehooky.com/api/mcp` (`.mcp.json`) | Claude, ChatGPT and any MCP client. Sign in with OAuth in the browser |
| Command | `npm i -g usehooky` (`../cli`) | A terminal, or an agent with a shell |

## Claude Code

```bash
claude plugin marketplace add usehooky/hooky-agent
```

```bash
claude plugin install hooky@hooky
```

Then `/mcp` to sign in to Hooky, or let the skill use the command. The skill reads freely and asks you before it makes a post, sends one or turns the daily run on.

## Any other agent

Copy `skills/hooky/` into the agent's skills folder, then:

```bash
npm i -g usehooky
```

```bash
hooky auth:login
```

```bash
hooky status
```

`hooky status` says whether you are signed in and what is ready. A Hooky account with a plan and a connected TikTok account is needed: https://usehooky.com

---
name: hooky
description: Run TikTok marketing for the user's app with Hooky. Finds short videos that are working in the app's niche right now, makes AI UGC posts from those patterns, sends them to the user's TikTok inbox as drafts, and reads the results the next day. Use when the user wants TikTok posts, hooks or UGC videos for their app, asks what is trending in their niche, asks how their posts did, or wants daily posting to run by itself.
metadata:
  version: "0.1.0"
  openclaw:
    homepage: https://usehooky.com
    requires:
      bins:
        - hooky
    primaryEnv: HOOKY_API_KEY
    envVars:
      - name: HOOKY_API_KEY
        required: false
        description: A key made in Hooky under Settings. Signs the hooky command in on a machine without a browser. Not needed after `hooky auth:login`.
    install:
      - kind: node
        package: usehooky
        bins: [hooky]
        label: Install the hooky command (npm)
---

# Hooky

Hooky markets the user's app on TikTok. It runs one loop a day:

1. **Trends.** Find short videos from the last 30 days, in the app's niche, that got far more views than their account usually gets.
2. **Make.** Write hooks from those patterns and make the posts: slideshows or AI UGC videos.
3. **Post.** Send finished posts to the user's TikTok inbox as drafts. The user adds a sound and publishes in TikTok.
4. **Results.** The next morning, read each post's views and feed what worked into tomorrow's trends and hooks.

You drive it with the `hooky` command. Every command prints a few lines; add `--json` for the full answer. A command that fails exits with 1 and prints what happened, then a `Try:` line. Do what the `Try:` line says before anything else.

## Set up (once)

```bash
npm i -g usehooky
hooky auth:login
```

`auth:login` prints an address and opens it in the browser. The user chooses Allow there; the command finishes by itself. Show the user the address if no browser opened. On a machine with no browser, ask the user for a key from Settings in Hooky and set `HOOKY_API_KEY`. Never ask the user to paste a password.

Then check what is ready:

```bash
hooky status
```

- No account or no plan: the user signs up and picks a plan at https://usehooky.com. You cannot do this for them.
- `TikTok: not connected`: run `hooky connect` and give the user the page it prints. Posts cannot be sent until they connect.

## Commands

| Command | Use it to |
| --- | --- |
| `hooky status` | See the app, plan, posts left this month, TikTok connection, posts in progress |
| `hooky trends` | See what is working in the niche: opening line, format, who is on screen, views against the account's usual, link |
| `hooky ideas` | Get hooks written from the user's own results |
| `hooky generate "<hook>"` | Make a slideshow with this hook; `--video` for a video |
| `hooky posts` | List recent posts and where each stands; `hooky posts <id>` for one |
| `hooky post <id>` | Send a finished post to the TikTok inbox as a draft |
| `hooky hold <id>` | Keep a post from being sent; `--release` lets it go |
| `hooky results` | Views per post, the week against the one before, revenue if connected |
| `hooky run` | Run the whole loop now |
| `hooky schedule` | See the daily run and how each step last went |
| `hooky schedule --daily` | Turn the daily run on; `--daily off` stops it; `--posts 7` sets posts a week |
| `hooky ask "<request>"` | Anything else, in the user's words: change a post, explain a result |

## The daily loop

When the user wants Hooky to run by itself, turn the daily run on once and leave it:

```bash
hooky schedule --daily
```

Hooky then reads trends, makes the day's posts and sends them each day at its own hours. `hooky schedule` shows each step, when it last ran and how it went.

When the user wants it now, or wants you to run each day's loop yourself:

```bash
hooky results          # 1. how yesterday's posts did
hooky trends           # 2. what is working in the niche
hooky run              # 3. make and send today's posts
hooky schedule         # 4. ten minutes later: what each step did
hooky posts            # 5. the posts themselves
```

Tell the user what was made and that the drafts are waiting in their TikTok inbox. They publish; you cannot.

To make one specific post instead, pick a pattern from `hooky trends` or a hook from `hooky ideas`, write the hook in the user's voice, then:

```bash
hooky generate "the hook, word for word"
hooky posts            # a few minutes later; repeat until it says ready
hooky post <id>        # only when the user asks to send it
```

## Rules

- **Drafts, not publishing.** `hooky post` sends a draft to the TikTok inbox. Never tell the user a post is live. Say it is in their drafts.
- **Send only when asked.** Run `hooky post <id>` when the user asked for that post to be sent, or when they turned the daily run on. Otherwise show it and ask.
- **Say only what the command said.** A post was sent only if the command printed `Sent`. Numbers come from `hooky results`; do not estimate.
- **Repeating is safe.** The same hook is one post however often `generate` is run, and `run` plans the day's posts once. If a command timed out, check `hooky posts` or `hooky schedule` before running it again.
- **Posts cost the user's allowance.** `hooky status` shows posts left this month. Do not generate posts the user did not ask for.
- **Trends are other people's videos.** Take the pattern (the opening, the format), not the words or the footage.

## When something fails

| It says | Do this |
| --- | --- |
| `Not signed in` or `did not accept the sign-in` | `hooky auth:login`, then run the command again |
| `TikTok` is not connected or needs reconnecting | `hooky connect`, give the user the page, wait for them, then run the command again |
| `The daily run is turned off` | Ask the user, then `hooky schedule --daily` |
| The plan ended or there is no plan | Send the user to https://usehooky.com to pick a plan. Stop until they have |
| No posts left this month | Tell the user when it resets (`hooky status`). Do not retry |
| `Too many calls` | Wait the seconds it says, then run the command again once |
| `Could not reach Hooky` or `took too long` | Check `hooky posts` and `hooky schedule` first, then run the command again once. If it fails twice, tell the user and stop |
| `hooky trends` has nothing yet | It says when the niche is read next. Use `hooky ideas` meanwhile |
| A post shows a problem | `hooky posts <id>` prints it. Make it again with `hooky generate`, or `hooky ask "<what to change>"` |
| `hooky: command not found` | `npm i -g usehooky` (needs Node 18 or later) |

If the same command fails twice with the same message, stop and tell the user what it said. Do not loop.

## Without the command line

Hooky is also an MCP server at `https://usehooky.com/api/mcp` (sign in with OAuth in the browser). The tools are the same loop: `get_status`, `get_trends`, `get_hook_ideas`, `start_post`, `list_posts`, `show_post`, `send_post`, `hold_post`, `get_results`, `run_loop`, `get_schedule`, `set_schedule`, `connect_account`, `ask_hooky`. Use the MCP tools when they are connected; otherwise use the command.

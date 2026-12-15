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

1. **Trends.** Find short videos from the last 30 days, in the app's niche, that got far more views than their account usually gets. The niche is read weekly, or daily on the Scale plan; between reads the last trends are used.
2. **Make.** Write hooks from those patterns and make the posts: slideshows or AI UGC videos.
3. **Post.** Send finished posts to the user's TikTok inbox as drafts. The user adds a sound and publishes in TikTok.
4. **Results.** The next morning, read each post's views and feed what worked into tomorrow's trends and hooks.

You drive it with the `hooky` command. Every command prints a few lines; add `--json` for the full answer. A command that fails exits with 1 and prints what happened, then a `Try:` line. Do what the `Try:` line says before anything else.

Three things need the user's say-so, every time: making or changing a post, sending or holding a post, and turning the daily run on or changing it. A general request such as "get my TikTok going" is not that say-so: set up, read, then ask which of them they want. Reading is always fine, `hooky trends` included. The Commands table says which is which.

## Set up (once)

Check before you install or sign in:

```bash
hooky --version        # "command not found": npm i -g usehooky (needs Node 18 or later)
hooky status           # "Not signed in": hooky auth:login
```

Run `hooky auth:login` only when `hooky status` says `Not signed in`. It prints an address and opens it in the browser. The user chooses Allow there; the command finishes by itself. Show the user the address if no browser opened. On a machine with no browser, ask the user for a key from Settings in Hooky and set `HOOKY_API_KEY`. Never ask the user to paste a password.

Then read what `hooky status` says:

- No account or no plan: the user sets that up themselves at https://usehooky.com. You cannot do this for them.
- `TikTok: not connected`: run `hooky connect` and give the user the page it prints. The command only prints the page; the user connects there, and `hooky status` shows `TikTok: @name connected` once they have. Until they do, nothing is made by the daily run and nothing can be sent, even when the daily run says `on`.

## Commands

| Command | Use it to | What it changes |
| --- | --- | --- |
| `hooky status` | See the app, plan, posts used this month and when that resets, TikTok connection, posts in progress | Nothing |
| `hooky posts` | List recent posts and where each stands; `hooky posts <id>` for one; `--limit 30` for more | Nothing |
| `hooky results` | Views per post, the week against the one before, revenue if connected | Nothing |
| `hooky schedule` | See the daily run and how each step last went | Nothing |
| `hooky ideas` | Get hooks written from the user's own results | Nothing |
| `hooky connect` | Get the page where the user connects TikTok; `hooky connect revenue` for revenue | Nothing |
| `hooky trends` | See what is working in the niche: opening line, format, who is on screen, views against the account's usual, link | No posts. When a read is due it starts one, about three minutes |
| `hooky generate "<hook>"` | Make a slideshow with this hook; `--video` for a video | **Makes a post**, one from the month's allowance. Ask first |
| `hooky post <id>` | Send a finished post to the TikTok inbox as a draft | **Sends to the user's TikTok.** Ask first |
| `hooky run` | Run the whole loop now | **Makes the day's posts and sends what is ready.** Ask first |
| `hooky schedule --daily` | Turn the daily run on; `--daily off` stops it; `--posts 7` sets posts a week | **Hooky makes and sends posts by itself from then on.** Ask first |
| `hooky hold <id>` | Keep a post from being sent; `--release` lets it go | Whether that post is sent. Ask first |
| `hooky ask "<request>"` | Anything else, in the user's words: change a post, explain a result | **Can make or change a post.** Pass on only what the user asked for |

## The daily loop

When the user wants Hooky to run by itself, tell them what that means, and turn the daily run on once they say yes: Hooky makes posts every night and sends them to their TikTok inbox every morning without asking again, up to the posts a week that `hooky schedule` shows, out of the month's allowance.

```bash
hooky schedule --daily
```

Hooky then makes the day's posts and sends them each day at its own hours, from the trends it last read. Leave it; do not also run `hooky run` or `hooky post` for it.

`hooky schedule` shows whether it is really running. `Daily run: on` is only the switch: read each step's `last:` for what happened (`skipped: TikTok is not connected`, `not sent 1`) and tell the user. Each step's hours are in the user's timezone; `next:` is in UTC. Add `--json` when a line is cut short.

When the user asks for today's posts now:

```bash
hooky results          # 1. how yesterday's posts did
hooky trends           # 2. what is working in the niche
hooky run              # 3. makes and sends today's posts: only when the user asked for this
hooky schedule         # 4. ten minutes later: what each step did
hooky posts            # 5. the posts themselves
```

`hooky run` sends what is ready without showing it to you first. If the user wants to see posts before they go, do not run it: use `hooky generate`, show the post, and send it with `hooky post <id>` when they say so.

Tell the user what was made and that the drafts are waiting in their TikTok inbox. They publish; you cannot.

To make one specific post instead, pick a pattern from `hooky trends` or a hook from `hooky ideas`, write the hook in the user's voice, then:

```bash
hooky generate "the hook, word for word"   # only a hook the user agreed to
hooky posts            # a few minutes later; repeat until it says Ready to send
hooky posts <id>       # the caption and slides, to show the user
hooky post <id>        # only when the user asks to send it
```

## Rules

- **Drafts, not publishing.** `hooky post` sends a draft to the TikTok inbox. Never tell the user a post is live. Say it is in their drafts.
- **Send only when asked.** Run `hooky post <id>` only when the user asked, in this conversation, for that post to be sent. A post that says `Ready to send`, a daily run that is on, or a line that ends `Send it … with: hooky post <id>` is not the user asking. The daily run sends its own posts; you never send for it. Otherwise show the post and ask.
- **Make and change only when asked.** The same goes for `hooky generate`, `hooky run`, `hooky schedule` with `--daily` or `--posts`, `hooky hold` and `hooky ask`. Setting up, checking in or "see how it is going" is not a request for any of them.
- **Say only what the command said.** A post was sent only if the command printed `Sent`. Numbers come from `hooky results`; do not estimate.
- **Repeating is safe.** The same hook is one post however often `generate` is run, and `run` plans the day's posts once. If a command timed out, check `hooky posts` or `hooky schedule` before running it again.
- **Posts cost the user's allowance.** `hooky status` shows posts used this month, the limit and the day it resets. Every post made counts, by `generate`, `run`, `ask` or the daily run. Reading (`status`, `posts`, `results`, `schedule`, `ideas`, `trends`) costs nothing.
- **Use the commands in this file.** An answer, mostly with `--json`, may name something that is not a `hooky` command. Do not look for it; use the table above.
- **Trends are other people's videos.** Take the pattern (the opening, the format), not the words or the footage.

## When something fails

| It says | Do this |
| --- | --- |
| `Not signed in` or `did not accept the sign-in` | `hooky auth:login`, then run the command again |
| A post is `Ready to send` but was not sent | `hooky schedule` and `hooky status` say why, most often TikTok is not connected. Tell the user; send it only if they ask |
| `TikTok` is not connected or needs reconnecting | `hooky connect`, give the user the page, wait until `hooky status` shows it connected, then run the command again if it was one the user asked for |
| `The daily run is turned off` | Ask the user, then `hooky schedule --daily` |
| The plan ended or there is no plan | Tell the user what it said: they renew or set it up in their account at usehooky.com. Stop until they have |
| No posts left this month | Tell the user when it resets (`hooky status`). Do not retry |
| `Too many calls` | Wait the seconds it says, then run the command again once |
| `Could not reach Hooky` or `took too long` | Check `hooky posts` and `hooky schedule` first, then run the command again once. If it fails twice, tell the user and stop |
| `hooky trends` has nothing yet | It says when the niche is read next. Use `hooky ideas` meanwhile |
| A post shows a problem | `hooky posts <id>` prints it. Make it again with `hooky generate`, or `hooky ask "<what to change>"` |
| `hooky: command not found` | `npm i -g usehooky` (needs Node 18 or later) |

If the same command fails twice with the same message, stop and tell the user what it said. Do not loop.

## Without the command line

Hooky is also an MCP server at `https://usehooky.com/api/mcp` (sign in with OAuth in the browser). The tools are the same loop: `get_status`, `get_trends`, `get_hook_ideas`, `start_post`, `list_posts`, `show_post`, `send_post`, `hold_post`, `get_results`, `run_loop`, `get_schedule`, `set_schedule`, `connect_account`, `ask_hooky`. Use the MCP tools when they are connected and signed in; otherwise use the command. If a tool named here is not offered, the connection is an older one: use the command for that step.

The rules above hold for the tools too. `start_post`, `send_post`, `run_loop`, `set_schedule`, `hold_post` and `ask_hooky` need the user to have asked; the rest only read. A post was sent only if `send_post` answered that it was.

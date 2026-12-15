# hooky

Hooky from the terminal, for people and for AI agents. Hooky finds what is working on TikTok in your app's niche, makes the posts, sends them to your TikTok inbox as drafts, and reads the results the next morning.

```bash
npm i -g usehooky
hooky auth:login
```

`auth:login` opens Hooky in your browser; choose Allow. On a machine without a browser, make a key in Hooky under Settings and set `HOOKY_API_KEY`, or run `hooky auth:login --key hk_...`.

## Commands that only read

| Command | What it shows |
| --- | --- |
| `hooky status` | Your app, plan, posts used this month, TikTok connection, posts in progress. Also says whether you are signed in |
| `hooky posts [id]` | Recent posts and where each stands (`--limit 30` for more) |
| `hooky results` | Views and revenue, post by post |
| `hooky schedule` | The daily run and how each step last went |
| `hooky ideas` | Hooks written from your own results |
| `hooky trends` | Videos from the last 30 days that got far more views than their account usually gets: the opening line, the format, who is on screen, the link. Read weekly, or daily on the Scale plan |
| `hooky connect [tiktok\|revenue]` | The page where you connect an account |

## Commands that make or send

These use your plan's posts for the month or put drafts in your TikTok inbox. An agent should run them only when you asked.

| Command | What it does |
| --- | --- |
| `hooky generate "<hook>"` | Makes a post with this hook (`--video` for a video). One post from the month's allowance |
| `hooky post <id>` | Sends a finished post to your TikTok inbox as a draft |
| `hooky run` | Runs the whole loop now: makes the day's posts and sends what is ready |
| `hooky schedule --daily` | Turns the daily run on: Hooky then makes and sends posts every day by itself (`--daily off` stops it); `--posts 7` sets posts a week |
| `hooky hold <id>` | Keeps a post from being sent (`--release` lets it go) |
| `hooky ask "<anything>"` | Hands a request to Hooky's own agent, which can make or change a post |

Also: `hooky auth:logout`.

Every command takes `--json`. A command that fails exits with 1 and prints what happened and a `Try:` line with what to do next. Repeating a command is safe: the same hook is one post, and the day's posts are planned once.

Posts are sent to TikTok as drafts. You add a sound and publish in TikTok.

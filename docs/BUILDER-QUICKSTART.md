# TIPS for builders: a quick start

**For you if** you're building an app with an AI coding tool and you don't read code.

TIPS makes the AI slow down and work *with* you. Before it writes anything, it explains how your app works today, asks what you want to happen, and lets you make the decisions. Then it builds the change in small steps. You try each step and say yes before it's saved. You stay in charge of what your app does.

This guide uses **Claude Code** in the Claude desktop app. TIPS also works in Cursor, GitHub Copilot, Gemini CLI, Windsurf and Codex: the commands are listed at the end.

---

## What you need

- A Mac or Windows computer.
- A **GitHub account**. TIPS is private for now, so ask Priya to invite you, then accept the invitation email.
- The **Claude desktop app** with a plan that includes Claude Code.
- About **20 minutes** for the setup. You only do it once.

---

## Part 1: Install (once)

### 1. Install Node.js
TIPS runs on Node.js. Go to **nodejs.org**, download the **LTS** version, and run the installer with the default options.

### 2. Download TIPS
1. Open **github.com/lakshmipriyagopalsamy/tips-agent** while signed in to GitHub.
2. Click the green **Code** button, then **Download ZIP**.
3. Unzip it and move the `tips-agent-main` folder into your **Documents** folder.

> Keep this folder where it is. TIPS runs from it, so moving or deleting it breaks TIPS.

### 3. Open your app in Claude Code
1. Open the Claude desktop app and go to the **Code** tab.
2. Start a new session in **your app's folder**. No app yet? Make an empty folder (for example `Documents/my-app`) and choose that. TIPS works for new apps too.

### 4. Ask Claude to install TIPS
Copy this message into Claude, word for word:

```
Please set up TIPS for this project:
1. Install the TIPS command from the folder Documents/tips-agent-main
   by running: npm install -g ~/Documents/tips-agent-main
2. If this folder isn't a git repository yet, run: git init
3. Run: tips init --tools claude --audience builder
4. Run: tips validate
Tell me in plain words whether it worked.
```

Claude may ask your permission before it runs each command. That's normal: read what it says, then allow it. On Windows, Claude will adjust the folder path for you.

### 5. Start a new session
Close this session and start a new one in the same folder, so Claude picks up the new TIPS commands. Type `/tips` and you should see **/tips-plan** and **/tips-implement** in the list.

---

## Part 2: Plan a change

Type `/tips-plan`, then describe what you want in your own words. For example:

```
/tips-plan Customers should be able to type a coupon code at checkout and get money off.
We have two codes: WELCOME10 for 10% off until end of March, and SAVE5 for $5 off until end of January.
```

Then:

1. **Claude restates what you asked for** and asks a few questions. Answer in your own words. If you don't know, say so: it will suggest a sensible default.
2. **It explains how your app works today**, in plain sentences.
3. **It checks your understanding** with a few questions about what should happen, for example *"If someone types an expired code, what should they see?"* There are no wrong answers: this is about you knowing what you're building. You can type `skip`, but it will ask why, and the plan records it.
4. **You make the decisions.** It shows you a short list of choices that are yours, like *"If a code is wrong, should checkout stop, or carry on without a discount?"* Each one has a recommendation. Say "ok" or pick something else. Technical choices are listed separately with its recommended defaults: ask about any you're unsure of.
5. **You approve the plan on one screen.** You'll see a Summary with a small picture of how it will work, then what will change, what to watch out for, your decisions, and the steps. Read it. If something doesn't match what you want, say so now.

The full plan is saved in your project under `.tips/plans/`. Open `plan.md` in your editor's preview, or on GitHub, to see the pictures drawn: how your app works today, how it will work after the change (new parts in green), and a map of the steps, coloured as they get done. You don't need to read the technical parts: they're for the AI and for any engineer who helps you.

---

## Part 3: Build it, one step at a time

Type `/tips-implement`. Claude builds **one step**, and asks for your **yes three times**:

| When | What you'll see | What to do |
|---|---|---|
| **1. Before it starts** | A short card: what you'll get from this step | Read it. Say **yes** to start. |
| **2. Before it saves** | A plain explanation of the change, and a **Try it** checklist, for example *"Type WELCOME10 at checkout: the total drops by 10%"* | **Actually try each item** in your app, and tell Claude what happened. Then say **yes** to save (commit) the step. |
| **3. Before it shares** | The description of the change | Say **yes** to share it as a draft for review, or **no** to keep it on your computer only. |

Then type `/tips-implement` again for the next step. Repeat until the plan is done.

### Steps that need an engineer
Some steps are marked **Engineer review: yes**: anything involving **money, personal information, logins or security**, or changes to saved data. Don't put those steps live until an engineer has looked at them. Send the engineer the shared draft, or ask Priya.

---

## Good habits

- **Never say yes without reading.** Each yes means "I've checked this and I stand behind it." The plan records who said yes.
- **Say stop whenever something feels off.** "Stop", "wait" and "explain that in plain words" all work.
- **Try every Try it item.** It's your main way of knowing the change works.
- **Never paste passwords, API keys or real customer data** into the chat.
- **One change at a time.** Finish or pause one plan before you start the next.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| `tips: command not found` | Node.js isn't installed, or the TIPS folder moved. Redo steps 1 and 2 of Part 1, then the install message in step 4. |
| `/tips-plan` doesn't appear | Start a new session in your app's folder. Still missing? Ask Claude: *"Run tips init --tools claude --audience builder again."* |
| *"The working tree isn't clean"* | You have unsaved changes from before. Ask Claude: *"Save my current changes as a commit first, and explain what they are."* |
| It stops and says a step is too big, or needs to change something outside the plan | That's TIPS doing its job. Ask it to explain in plain words, then choose one of the options it gives you. |
| It says there's no GitHub remote | Your project isn't on GitHub, so steps are saved on your computer only. That's fine for trying TIPS. |

---

## Using a different AI tool

Change `--tools claude` in the install message to your tool, then use these commands. You can also plan in one tool and build in another: install both (`--tools claude,copilot`), then ask your AI to *"run tips handoff and show me how to start the next step"*.

| Tool | `--tools` | Plan | Build the next step |
|---|---|---|---|
| Cursor | `cursor` | `/tips-plan` | `/tips-implement` |
| GitHub Copilot (VS Code) | `copilot` | `/tips-plan` | `/tips-implement` |
| Gemini CLI | `gemini` | `/tips:plan` | `/tips:implement` |
| Windsurf | `windsurf` | `/tips-plan` | `/tips-implement` |
| Codex | `codex` | say "tips plan: …" | say "tips implement" |

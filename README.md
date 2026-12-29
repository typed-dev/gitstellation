<div align="center">

<img src="assets/banner.jpg" alt="GITSTELLATION, spelled in stars. Your git history is a movie." width="100%">

# Your git history is a movie.

**`/trailer` turns any repository into a cinematic trailer. Six styles, one true story: yours.**<br>
Written by Claude from your log, checked against git, rendered and scored on your machine.

[![test](https://github.com/typed-dev/gitstellation/actions/workflows/test.yml/badge.svg)](https://github.com/typed-dev/gitstellation/actions/workflows/test.yml)
[![MIT](https://img.shields.io/badge/license-MIT-8fb0ff)](LICENSE)
[![npm dependencies: 0](https://img.shields.io/badge/npm_dependencies-0-ffb070)](skills/trailer/scripts)



https://github.com/user-attachments/assets/2f8b79be-9af2-4303-b8ce-e598bff3283f


<img src="assets/demo.gif" alt="A sky of commits collapses, explodes into a galaxy, draws a big red button and spells BREWBOT" width="760">

<sub>BREWBOT, a fictional coffee machine with 96 commits and 400 kg of beans. <a href="examples/make-demo-repo.mjs">Build its repo yourself.</a></sub>

</div>

## Get your trailer

```
/plugin marketplace add typed-dev/gitstellation
/plugin install gitstellation@gitstellation
```

Open a repository in Claude Code and type:

```
/trailer
```

You need git, Node.js 22+, [ffmpeg](https://ffmpeg.org) and any Chrome, Chromium or Edge. There is nothing to `npm install`.

<details>
<summary>Other ways to install, other agents</summary>

Any agent that reads `SKILL.md` can use it. Copy the skill folder where your agent looks for skills, for example:

```sh
git clone https://github.com/typed-dev/gitstellation
cp -R gitstellation/skills/trailer ~/.claude/skills/trailer
```

If another plugin already owns `/trailer`, use `/gitstellation:trailer`.
</details>

## Pick a look

Before it renders anything, Claude shows you your own trailer in six styles and asks which one you want.

<img src="assets/styles.jpg" alt="The same three moments of the BREWBOT trailer as a constellation, a blockbuster, kinetic type, a git log, a grindhouse print and a silent film" width="100%">

Or say it up front: `/trailer as a silent film`.

## You already wrote the script

Somewhere in your log there is a commit from 3 AM. A feature that was added at 22:14, labelled at 22:15 and removed the next day. A two-month silence, and whatever ended it.

<img src="assets/storyboard.jpg" alt="Nine frames of the BREWBOT trailer: the first commit, the first night, 400 kg of beans, six days of darkness, five commits in one minute, the storm, the rename, the big bang and the galaxy" width="100%">

Claude reads the whole history, finds the character and the turn, and writes a screenplay. The engine does the rest. In the constellation style:

| In the trailer | In your repository |
| --- | --- |
| a star | a commit |
| its brightness | the lines it added |
| the dust around it | the files it touched |
| orange stars | commits between midnight and 5 AM |
| an empty sky | the days nobody committed |
| the melody, in every style | your commit hashes, played as notes |

In Blockbuster the commits light the windows of a city. In Kinetic they are squares, in Log they are the letters themselves.

## It is not allowed to make things up

A trailer about your project is only funny if it is true. Before anything renders, [`check.mjs`](skills/trailer/scripts/check.mjs) compares the screenplay with git:

```
scene 8 (bang): quote is not in the message of b32e80d: "feat: descale at full pressure"
scene 13 (title): 7431 is not in facts.json. Count it in log.txt, then add "verified": "how you counted"
```

Invented quotes, unknown commits, unexplained numbers, email addresses and tokens stop the render. The jokes are Claude's. The facts are yours.

## It draws, too

<img src="assets/figures.jpg" alt="Constellations of a rocket, a ghost, a database, a bomb, a robot and a skull" width="100%">

Twenty-two drawings are built in, any short text works, and Claude can sketch new ones for your story. Eleven commits or three thousand, all of them are on screen.

## Direct it yourself

```
/trailer make it about the migration, and be merciful
/trailer ~/code/api kinetic, for our launch, no jokes about the outage
/trailer only the last release
```

Or edit `.trailer/screenplay.json` and render again:

```sh
node skills/trailer/scripts/render.mjs .trailer --styles    # six looks to choose from
node skills/trailer/scripts/render.mjs .trailer --sheet     # storyboard, a second or two
node skills/trailer/scripts/render.mjs .trailer             # 1080p mp4 with score, a minute or two
node skills/trailer/scripts/render.mjs .trailer --gif 20:6  # a GIF for your README
```

The format is one page long: [screenplay.md](skills/trailer/references/screenplay.md).

## Questions

**Does my code leave my machine?** The scripts work offline and upload nothing. Claude reads commit messages and statistics to write the screenplay, just as it reads anything else you ask it about. The trailer shows your project name and the messages it quotes, so watch it before you share one from a private repository.

**Will it change my repository?** It only writes to `.trailer/`, which ignores itself.

**Does it work without Claude?** Yes. `analyze.mjs` writes a plain screenplay that renders as it is. It is just not funny.

**Is the music licensed?** It is synthesized from scratch for each trailer. Use it anywhere.

## Contributing

The most welcome pull requests are new drawings, a few polylines in [`figures.cjs`](skills/trailer/engine/figures.cjs), and new styles, one file in [`styles/`](skills/trailer/engine/styles). Run `node --test` before you send it.

Made a trailer? Post it in [Discussions](https://github.com/typed-dev/gitstellation/discussions). If it made you laugh, a star is a commit of its own.

<sub>MIT. Bundled fonts are under the SIL Open Font License.</sub>

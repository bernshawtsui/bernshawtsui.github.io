# bernshawtsui.github.io

Source for [bernshawtsui.github.io](https://bernshawtsui.github.io/), my personal site. It is built with [Hugo](https://gohugo.io/) and the [PaperMod](https://github.com/adityatelange/hugo-PaperMod) theme, and hosted on GitHub Pages.

What's on it:

- [About](https://bernshawtsui.github.io/about/) and [Resume](https://bernshawtsui.github.io/resume/)
- [Blog](https://bernshawtsui.github.io/posts/): posts on data engineering
- [NRIC Tool](https://bernshawtsui.github.io/nric-tool/): validate and generate Singapore NRIC numbers in the browser
- [wyde](https://bernshawtsui.github.io/wyde/): a macOS markdown viewer for wide tables
- [Spark](https://bernshawtsui.github.io/spark-shuffle/): an interactive walkthrough of a Spark shuffle

## Run it locally

The theme is a git submodule, so clone with submodules:

```sh
git clone --recurse-submodules https://github.com/bernshawtsui/bernshawtsui.github.io.git
cd bernshawtsui.github.io
hugo server
```

The site is then at <http://localhost:1313/>. It needs Hugo 0.146 or newer; the deploy uses 0.154.0. If `themes/PaperMod` is empty after cloning, run `git submodule update --init`.

## Deploy

Pushing to `main` deploys the site. `.github/workflows/deploy.yaml` builds it with Hugo and publishes it to GitHub Pages, so `public/` is never committed.

## Where things are

| Path | What it holds |
|---|---|
| `hugo.yaml` | Site settings, the top menu and the Giscus comment settings |
| `content/` | Pages and, under `posts/`, the blog |
| `layouts/` | Templates for the two custom pages (NRIC Tool, Spark) and small additions to the theme |
| `assets/css/extended/` | Site-wide CSS that PaperMod bundles with its own. Holds the accent colour. |
| `static/` | Files served as they are: images, `resume.pdf`, and the CSS and JS of the custom pages |
| `themes/PaperMod/` | The theme submodule. Change the site through `layouts/` and `hugo.yaml`, not here. |

## Common changes

- **Write a post.** Add `content/posts/YYYYMMDD-title.md` and copy the front matter from an existing post. Most posts wrap their text in the `justify` shortcode. Images go in `static/images/posts/<post-file-name>/` and are placed with the `figure` shortcode.
- **Update the resume.** Replace `static/resume.pdf`. The Resume page embeds that file.
- **Add a menu tab.** Add an entry under `menu.main` in `hugo.yaml`.
- **Add a custom page.** It has three parts: a content file that sets `type`, a template at `layouts/<type>/single.html`, and a stylesheet in `static/css/` that `layouts/partials/extend_head.html` loads for that type.

## Styling

The look is PaperMod plus one accent colour.

**The accent.** `assets/css/extended/accent.css` defines it as CSS variables (`--accent`, `--accent-hover`, `--on-accent`, `--accent-soft`, `--accent-line`), once for light and once for dark, and applies it across the site: links, the active menu tab, hover states, quote blocks and the wash behind the header. To change the site's colour, change the variables at the top of that file.

**Custom pages** take everything else from the theme, so every tab reads as the same site:

- Greys, radius and spacing come from PaperMod's CSS variables, defined in `themes/PaperMod/assets/css/core/theme-vars.css`. Colour comes from the accent variables.
- The font is inherited from the theme. No web fonts.
- The title uses the theme's `.post-title` and `.post-description` classes.
- Colour that carries meaning is the exception: the partition colours on the Spark page, and green and red for valid and invalid in the NRIC tool.

**Buttons.** In a post or page, `<a class="cta" href="…">…</a>` shows a link as the site's primary button.

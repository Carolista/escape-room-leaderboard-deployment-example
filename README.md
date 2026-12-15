# Deploying a React + Vite Project to GitHub Pages with GitHub Actions

This project (Escape Artists, a front-end-only React app that uses mock data) is a worked example of **continuous deployment**: every time you push to `main`, GitHub automatically builds your app and publishes it to a public URL. There is nothing to run in the terminal and nothing to redeploy by hand.

**Live site for this example:** https://carolista.github.io/escape-room-leaderboard-deployment-example/

## How it works (big picture)

1. You push code to the `main` branch.
2. A **GitHub Actions workflow** ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) starts on a GitHub-hosted virtual machine.
3. The workflow installs your dependencies, runs `npm run build` (Vite creates an optimized `dist/` folder), and uploads `dist/`.
4. A second job in the workflow publishes that folder to **GitHub Pages**.
5. Your site is live at `https://<your-username>.github.io/<your-repo-name>/`.

GitHub Pages only hosts **static files** (HTML, CSS, JS, images). That works here because this app has no back end; it's a React app compiled into static files.

## What to change in your own project

Everything below is already done in this repo. To deploy _your_ project, you need to make the same kinds of changes. The file names are links so you can see each one.

### 1. `.gitignore`: keep generated folders out of the repo

[`.gitignore`](.gitignore) lists `node_modules` and `dist`. These are generated (by `npm install`/`npm ci` and `npm run build`), so they should never be committed. The workflow recreates both on every run.

> If you've already committed either folder, remove it from Git (this doesn't delete your local copy):
>
> ```bash
> git rm -r --cached node_modules dist
> ```

### 2. `vite.config.js`: set the `base` path

[`vite.config.js`](vite.config.js) has this line:

```js
base: '/escape-room-leaderboard-deployment-example/',
```

A project site on GitHub Pages is served from a **sub-folder named after the repo** (`https://<username>.github.io/<repo-name>/`), not from the root of the domain. Without `base`, the built `index.html` asks for `/assets/index-abc.js`, which doesn't exist on that domain, and you get a blank page. With `base`, Vite writes every asset URL with the repo name in front.

Replace the value with **your** repo name, keeping the leading and trailing slash. It must match exactly, including capitalization.

Side effect: during `npm run dev`, your local app is now at `http://localhost:5173/<repo-name>/` instead of `http://localhost:5173/`.

### 3. `src/App.jsx`: tell React Router about the base path

In [`src/App.jsx`](src/App.jsx):

```jsx
<BrowserRouter basename={import.meta.env.BASE_URL}>
```

Your routes (`/rooms`, `/leaderboard`, ...) now actually live at `/<repo-name>/rooms`, etc. `basename` tells React Router to strip and add that prefix so your `<Route path="rooms">` and `<Link to="/rooms">` code stays unchanged.

`import.meta.env.BASE_URL` is a value Vite provides. It's whatever you set as `base` in `vite.config.js`, so the repo name only has to be written in one place.

### 4. Image paths: don't start them with `/`

A path like `src="/images/photo.png"` means "from the root of the domain," which skips the repo-name folder and breaks on GitHub Pages. Anything that lives in the `public/` folder needs the base path added. See these files for examples:

- [`src/pages/Home.jsx`](src/pages/Home.jsx) and [`src/pages/About.jsx`](src/pages/About.jsx):
  ```jsx
  src={`${import.meta.env.BASE_URL}images/escape-artists-storefront.png`}
  ```
- [`src/components/Header.jsx`](src/components/Header.jsx), [`Footer.jsx`](src/components/Footer.jsx), and [`RoomCard.jsx`](src/components/RoomCard.jsx) do the same for `building-lock.svg`.
- [`src/mock-data/rooms.json`](src/mock-data/rooms.json): image paths in the data were changed from `"/images/room-time-warp.png"` to `"images/room-time-warp.png"` (no leading slash), and [`RoomCard.jsx`](src/components/RoomCard.jsx) adds `BASE_URL` in front when it renders them.

`BASE_URL` already ends with a slash, so don't add another one.

Things Vite handles for you and you don't need to change: `<link>` and `<script>` tags in [`index.html`](index.html) (including the favicon), CSS files, and anything you `import` into your JS.

> **Search your own project** for `src="/`, `href="/`, `url(/`, and for image paths stored in data files, and fix any that point to files in `public/`. Don't change `<Link to="/rooms">`; those are router paths, and `basename` handles them.

### 5. `.github/workflows/deploy.yml`: the CI/CD workflow

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) is the heart of the automation. GitHub looks in `.github/workflows/` for YAML files and runs them when their trigger happens. Indentation matters in YAML, so copy carefully. In order, the file contains:

| Section                 | What it does                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                  | The label you'll see in the repo's **Actions** tab.                                                                                                     |
| `on`                    | The triggers: a push to `main`, or a manual run (`workflow_dispatch`) from the Actions tab.                                                             |
| `permissions`           | Lets the workflow's temporary token publish to Pages. Without these, the deploy step fails.                                                             |
| `concurrency`           | Prevents two deployments from running over each other.                                                                                                  |
| `jobs.build`            | Checks out your code, installs Node 24, runs `npm ci` (a clean install from `package-lock.json`), runs `npm run build`, and uploads the `dist/` folder. |
| "Add SPA fallback page" | Copies `dist/index.html` to `dist/404.html` (see the next section).                                                                                     |
| `jobs.deploy`           | Waits for `build` to succeed (`needs: build`), then publishes the uploaded folder to Pages and reports the live URL.                                    |

Each step with `uses:` runs a pre-made action from GitHub; each step with `run:` runs a shell command, the same thing you'd type in your own terminal.

If your React project's `package.json` is **at the root of the repo** (as in this example), you shouldn't need to edit this file for a standard Vite project. If your project's Node version or build command differs, adjust `node-version` and the `npm run build` line.

#### If your project is in a subfolder of the repo

Sometimes the repo root holds more than the React app, and the app lives in a subfolder (for example, `client/`, with `client/package.json`, `client/vite.config.js`, and `client/src/`). In that case:

- **Keep the workflow file at the repo root** in `.github/workflows/deploy.yml`. GitHub ignores workflow files inside subfolders.
- **Leave `base` and `basename` alone.** The `base` value is still `/<repo-name>/`, because GitHub Pages serves the site by repo name no matter where the app sits in the repo. Steps 2-4 above don't change.
- **Edit the workflow** so it builds from the subfolder. Using `client` as the example folder name (replace it with yours):

  ```yaml
  jobs:
    build:
      runs-on: ubuntu-latest
      defaults:
        run:
          working-directory: client # npm ci, npm run build, and cp run here
      steps:
        - name: Check out the code
          uses: actions/checkout@v7

        - name: Set up Node.js
          uses: actions/setup-node@v7
          with:
            node-version: 24
            cache: npm
            cache-dependency-path: client/package-lock.json # not in the repo root

        # ...Install, Build, and SPA fallback steps stay exactly the same...

        - name: Upload the dist folder
          uses: actions/upload-pages-artifact@v5
          with:
            path: client/dist # full path from the repo root
  ```

  Why each change is needed:

  | Change                                        | Reason                                                                                                                  |
  | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
  | `defaults.run.working-directory`              | `run:` steps start at the repo root by default, where there's no `package.json`. This applies only to `run:` steps.     |
  | `cache-dependency-path`                       | `setup-node` looks for `package-lock.json` in the repo root unless you tell it where it is.                             |
  | `path: client/dist` in the upload step        | `uses:` steps ignore `working-directory`, so this path is relative to the repo root.                                    |

- **Optional:** under `on: push:`, add `paths: ['client/**']` so the site is only rebuilt when the app changes. If you do this, changes to `.github/workflows/deploy.yml` won't trigger a deploy either, unless you also add `'.github/workflows/**'` to the list.
- **Run local commands from the subfolder:** `cd client` before `npm install`, `npm run dev`, `npm run build`, etc. The `.gitignore` can live in that subfolder, too, as long as it lists `node_modules` and `dist`.

#### Why `404.html`? (single-page app refresh problem)

React Router changes the URL without asking the server for a new page. That's fine while you click around, but if you **refresh** on `/rooms` or paste that link into a new tab, the browser asks GitHub for a real file called `rooms`, which doesn't exist, so you get GitHub's 404 page.

The fix is to have the site's 404 page be your app. GitHub Pages serves `404.html` for any missing path, so by making it a copy of `index.html`, your app loads, React Router reads the URL, and shows the right page. That's the `cp dist/index.html dist/404.html` step.

## Setting up the GitHub repo

Do these steps **once** on GitHub.

1. **Create the repo and push your code.** The repo needs to be public (or you need a paid plan for Pages on private repos). Your default branch should be `main`. Make sure the changes above and the `.github/workflows/deploy.yml` file are committed.
2. **Turn on Pages with GitHub Actions as the source.**
   1. On your repo, go to **Settings → Pages**.
   2. Under **Build and deployment → Source**, choose **GitHub Actions** (not "Deploy from a branch").
3. **Trigger a deployment.** If you pushed to `main` before step 2, the first run probably failed because Pages wasn't enabled yet. Go to the **Actions** tab, choose **Deploy to GitHub Pages** in the left sidebar, click **Run workflow**, then **Run workflow** again. (Any new push to `main` also works.)
4. **Watch it run.** In the **Actions** tab, click the running workflow. You'll see the `build` job and then the `deploy` job. A green check means success; a red X means click into it and read the log of the step that failed.
5. **Visit your site.** The URL is shown in the `deploy` job and at **Settings → Pages**:
   `https://<your-username>.github.io/<your-repo-name>/`

   The first deployment can take a minute or two to show up.

## Day-to-day workflow

After the one-time setup, deploying is just:

```bash
git add .
git commit -m "Describe your change"
git push
```

Within a minute or two, the Actions tab shows a new run, and your live site is updated. There's no `gh-pages` package and no manual redeploy command.

## Testing the production build locally

Before pushing, you can check that the production build works the way it will on GitHub:

```bash
npm run build     # creates dist/
npm run preview   # serves dist/ at http://localhost:4173/<repo-name>/
```

## Troubleshooting

| Symptom                                                      | Likely cause                                                                                                                                       |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Blank white page, console shows 404s for `/assets/...` files | `base` in `vite.config.js` is missing or doesn't match your repo name.                                                                             |
| Page loads, but shows "Not Found" or no content              | `basename` is missing on `BrowserRouter` in `App.jsx`.                                                                                             |
| Some images are broken                                       | Those paths still start with `/` instead of using `import.meta.env.BASE_URL`.                                                                      |
| Refreshing on `/rooms` shows a GitHub 404 page               | The `404.html` copy step is missing from the workflow.                                                                                             |
| Deploy job fails with a message about Pages or permissions   | Pages **Source** isn't set to **GitHub Actions**, or the `permissions` block in the workflow is missing.                                           |
| Build job fails                                              | Run `npm ci` and `npm run build` locally to reproduce. Check that `package-lock.json` is committed and that `npm run build` works on your machine. |
| Build fails with "no package.json" or "lock file not found"  | Your project is in a subfolder, but the workflow doesn't set `working-directory` and `cache-dependency-path` (see step 5).                         |
| Build succeeds, but upload fails with "No files were found"  | Your project is in a subfolder, but the upload step still says `path: dist` instead of `path: <subfolder>/dist`.                                   |
| Workflow doesn't start at all                                | The file isn't in exactly `.github/workflows/`, has a YAML indentation error, or you pushed to a branch other than `main`.                         |

## About the app itself

Escape Artists is a fictional St. Louis escape-room business with Home, About, Rooms, and Leaderboard pages. It's built with React, React Router, and Vite, and uses mock JSON data in [`src/mock-data/`](src/mock-data). To run it locally:

```bash
npm install
npm run dev
```

Then open the `localhost` URL shown in the terminal. Remember to include the `/<repo-name>/` part.

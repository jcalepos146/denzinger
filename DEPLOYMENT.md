# Deploy Eodem Sensu

The reader is published at <https://jcalepos146.github.io/denzinger/>. The repository holds only the sources. GitHub Actions builds the site from them and publishes it; nothing generated is committed.

## Build and preview

```sh
python3 -m unittest discover -s tests
python3 build/build.py --repo jcalepos146/denzinger --url https://jcalepos146.github.io/denzinger/
python3 -m http.server -d dist
```

Open <http://localhost:8000/> to preview the reader. The build output also contains the standalone entry pages, source editions, public exports and redirects.

## Publish

[Pages settings](https://github.com/jcalepos146/denzinger/settings/pages) must have **GitHub Actions** selected as the source. The **Build and publish** workflow (`.github/workflows/pages.yml`) then runs the tests and the strict build on every pull request, and on every push to `main` it builds `dist/` and deploys it. To publish again without a change, run the workflow by hand from the Actions tab.

Do not commit `dist/` or copy it into the repository root: `.gitignore` excludes it, and a strict build failure in a pull request means the change would not publish.

## Local source archives and sealed research

Keep the five original archives outside the checkout or in the ignored `source-archives/` directory. Preview them with Python 3.10 or later.

```sh
python3 tools/source_archive.py "/path/to/folder-with-the-five-ZIPs"
```

The site publishes the vetted edition catalogue and the existing encrypted scholarship. Use the local preview for raw archives and keep decrypted research in the ignored `private/` directory. The preview listens on this computer and never extracts the source files into the public build. See [Sealed research](README.md#sealed-research) for the password workflow.

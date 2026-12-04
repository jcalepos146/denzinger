# CI pipeline: fast validation without weaker release gates

## Measured baseline (December 4, 2026)

[Actions run 92](https://github.com/jcalepos146/denzinger/actions/runs/47394274216) passed on the PR #43 branch. Source tests: 9.38 seconds (108 tests); strict build: about 4.6 seconds; npm driver installation: about 2 seconds. The interval from npm completion to the first Chromium download was approximately 10 minutes 25 seconds, during OS/browser preparation. Full Chromium, FFmpeg and headless-shell downloads took about 8.4 seconds and included more than 300 MiB of browser archives. The browser checks eventually passed.

## Fast path

- Pin the hosted build image to Ubuntu 24.04 LTS and Playwright to 1.65.2. Use the runner's preinstalled Chrome via Playwright's supported chrome channel; log actual browser and driver versions.
- Do not run apt or `playwright install --with-deps` on every PR. If Chrome is absent, install only the bundled Chromium headless shell. This fallback assumes the hosted runner has necessary libraries and fails if it does not. Local bundled Chromium remains supported.
- Keep the single build job: source tests, strict build, JS syntax and desktop/mobile browser checks must all succeed. The same artifact is uploaded for deployment on main. There is no advantage to adding an artifact transfer and another runner for a roughly five-second build.
- Bound browser setup and test steps to two minutes each, the build job to five minutes, and individual browser assertions to ten seconds. Print viewport timings and diagnostics. No assertion retries or swallowed failures.
- Superseded PR runs are cancelled; main deployments are not cancelled mid-run merely because a new commit arrives. Publication and endpoint verification remain gated on build success.

Official references: [GitHub Ubuntu runner inventory](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md), [Playwright browser channels and headless shell](https://playwright.dev/docs/browsers).

## Validation and monitoring

Compare the first optimized run to the previous successful baseline using Actions step durations, not estimates. Target a sub-minute build when the hosted runner is ready and Chrome is available; queue time and deployment propagation are separate, and no duration is guaranteed. Keep the fast path if the existing assertions pass. If Chrome compatibility changes, deliberately choose the bundled browser and investigate; do not bypass browser validation. Consider caching npm or browser archives only if measurements show that installation is again a meaningful bottleneck. Review the pinned driver and runner version periodically.

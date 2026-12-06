# Direct submission inbox

The public problem pages send a multipart form to the hosted copy of `worker.mjs`. The service validates the current problem and the version of its prior attempts against `docs/data/intake.json`. Rebuild the catalog with `python3 scripts/build.py` when either changes. GitHub Pages serves the archive. Research submissions live in the separate private object store.

The receiver runs as an ES module on Sites with an R2 binding named `BUCKET`. Configure `REVIEWER_EMAIL` as a protected environment value for the owner's verified sign-in email. The host supplies verified identity headers. Use the [maintainer inbox](https://bootstrap-science-submissions.grassyheart8.chatgpt.site/review) to review evidence and reclaim storage. If moving the worker to another platform, replace the identity integration before exposing the review routes.

To move the inbox, change `INBOX` in `scripts/build.py` and rebuild. The problem-page forms and `docs/data/connector.json` change together, and installed MCP connectors from version 1.1.0 read the new address from that file before each submission. Version 1.0.0 has the original address built in, so keep that address accepting submissions until those users have updated.

To publish receiver changes, copy `worker.mjs` to `worker/index.js` in the existing Bootstrap the Science submissions Site, keep its hosting configuration and storage binding, rebuild, and deploy the saved Site version. Updating GitHub Pages publishes the form and catalog separately. Run the receiver checks locally with Node 22 or later.

```sh
node --test tests/receiver.test.mjs
```

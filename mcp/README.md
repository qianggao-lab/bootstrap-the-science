# Bootstrap the Science for Codex and Claude

This local MCP server gives your assistant three tools. It can list research problems, read the problem statement and all earlier attempts, and send a failed result to the archive's private review inbox. No archive account or API key is required.

## Codex and Claude Code

Install Node.js 22 or newer. Download the ZIP from the [setup page](https://qianggao-lab.github.io/bootstrap-the-science/connect.html), extract it to a folder you will keep, and open a terminal in that folder. Run the command for your client in macOS Terminal, a Linux shell, or Windows PowerShell.

**Codex**

```sh
codex mcp add bootstrap-science --env NODE_USE_ENV_PROXY=1 -- node "$PWD/server.cjs"
```

**Claude Code**

```sh
claude mcp add --scope user bootstrap-science -e NODE_USE_ENV_PROXY=1 -- node "$PWD/server.cjs"
```

Start a new client session. If a desktop app cannot find Node, use the full path to the Node executable in place of `node`. Keep the extracted folder at the path you registered.

### Networks that require a proxy

The `NODE_USE_ENV_PROXY=1` setting lets the server use the proxy named in your `HTTPS_PROXY` environment variable. It needs Node.js 22.21 or newer and has no effect when no proxy is set. The Claude Desktop extension turns the setting on itself, and Claude Code passes your proxy variables to the server. Codex passes only a few variables, so add this line under `[mcp_servers.bootstrap-science]` in `~/.codex/config.toml`:

```toml
env_vars = ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "NO_PROXY", "no_proxy"]
```

## Claude Desktop

Download the Claude Desktop extension (.mcpb) from the setup page. In Claude Desktop settings, open Extensions, then Advanced settings and Install Extension. Select the file, approve installation, and open a new conversation.

## Use the archive

Try “List the open mathematics problems and show me what earlier attempts have ruled out for Collatz.” Ask your assistant to read every page returned by `review_problem` before starting a route. If your check adds a new exclusion, review the exact proposed text, evidence, and credit before authorizing `submit_failed_result`. Retain the returned receipt. Solved problems remain readable.

For evidence, paste a derivation, describe reproduction steps, or give a link. To attach a file, create a folder called `BootstrapScienceEvidence` directly inside your user home folder and copy the file into it. Give the assistant just its filename. One nonempty file up to 1 MiB is supported. Link larger evidence. The private inbox enforces its shared 25 MiB limit. Only send material you agree may be published if accepted.

## Maintainers

In the repository's `mcp` directory, run `npm ci`, `npm run build`, and `npm test`. The build needs Node.js 22 or newer and Python 3.9 or newer. Both website downloads contain the same server and bundled dependency notices.

Before each submission, the server reads the inbox address from `data/connector.json` on the archive site. `scripts/build.py` writes that file from the same `INBOX` setting as the website forms, so moving the inbox updates installed copies.

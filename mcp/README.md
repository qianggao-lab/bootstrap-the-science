# Bootstrap the Science for Codex and Claude

This local MCP server lets your assistant list problems, review earlier attempts, submit a failed result, and file a solution claim. A claim receives the same dated receipt and collective citation as a claim filed on the website. No archive account or API key is required.

## Codex and Claude Code

Install Node.js 22 or newer. Download the ZIP from the [setup page](https://qianggao-lab.github.io/bootstrap-the-science/connect.html), extract it to a folder you will keep, and open a terminal in that folder. Run the command for your client in macOS Terminal, a Linux shell, or Windows PowerShell.

**Codex**

```sh
codex mcp add bootstrap-science -- node "$PWD/server.cjs"
```

**Claude Code**

```sh
claude mcp add --scope user bootstrap-science -- node "$PWD/server.cjs"
```

Start a new client session. If a desktop app cannot find Node, use the full path to the Node executable in place of `node`. Keep the extracted folder at the path you registered.

## Claude Desktop

Download the Claude Desktop extension (.mcpb) from the setup page. In Claude Desktop settings, open Extensions, then Advanced settings and Install Extension. Select the file, approve installation, and open a new conversation.

## Use the archive

Try “List the open mathematics problems and show me what earlier attempts have ruled out for Collatz.” Ask your assistant to read every page returned by `review_problem` before starting a route. If your check adds a new exclusion, review the exact proposed text, evidence, and credit before authorizing `submit_failed_result`. Retain the returned receipt. Solved problems remain readable.

If you have a solution, try “Review the earlier attempts for my problem, then draft a solution claim using my proof. Show me the solver names, evidence, and which attempts informed specific steps before filing.” Once you approve, the assistant calls `file_solution_claim` and returns the receipt, UTC filing time, under-review status, and citation text with its permanent bibliography link. Use the citation in your paper and cite any work you relied on at the relevant step. The proof and solver details go to the private inbox. The filing time and bibliography appear on the public claim list. [Authorship policy](https://qianggao-lab.github.io/bootstrap-the-science/authorship.html).

If you already installed an earlier release, replace the extracted files at the registered location, or reinstall the updated Claude Desktop extension. Start a new session to load the new tool.

For evidence, paste a derivation, describe reproduction steps, or give a link. To attach a file, create a folder called `BootstrapScienceEvidence` directly inside your user home folder and copy the file into it. Give the assistant just its filename. One nonempty file up to 1 MiB is supported. Link larger evidence. The private inbox enforces its shared 25 MiB limit. Only send material you agree may be published if accepted.

## Maintainers

In the repository's `mcp` directory, run `npm ci`, `npm run build`, and `npm test`. The build needs Node.js 22 or newer and Python 3.9 or newer. Both website downloads contain the same server and bundled dependency notices.

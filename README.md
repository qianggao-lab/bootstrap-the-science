# Bootstrap the Science

Initiated by [Qiang Gao](https://github.com/qianggao-lab).

**Mission.** Make the evidence from unsuccessful research attempts available to the next person working on the problem. Open problems accept submissions. Solved problems preserve every earlier attempt alongside the verified solution. Each record connects a proposed route to its assumptions, the check it failed, and a precise account of what remains possible.

[Explore the archive](https://qianggao-lab.github.io/bootstrap-the-science/) · [Read the mission](https://qianggao-lab.github.io/bootstrap-the-science/mission.html) · [Contribute an attempt](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html)

## Why I want to decentralize science

> When we give most of the credit to positive results, we tend to look to researchers whose earlier successes we already know and trust. Someone working on the same question for the first time may discover exactly why a promising idea fails. I want that person to have a place to publish what they learned and receive credit for it.

Qiang Gao, initiator of Bootstrap the Science. [Read the full declaration](https://qianggao-lab.github.io/bootstrap-the-science/mission.html#declaration).

## The idea

A research notebook often contains the most useful warning a paper leaves out. An algorithm violates a conservation law. An approximation fails when two concentrations are comparable. A search runs to its limit with the conjecture still open. Preserving the exact check gives the next researcher a place to begin.

The bootstrap analogy supplies a discipline for drawing conclusions. Start with several possible routes. Impose a necessary condition. Keep track of exactly which candidates it excludes. Repeat where the assumptions are compatible. A numerical mismatch can identify a bad parameter choice. A counterexample can rule out a universal claim. A timeout can document the cost of a particular search. Each supports a different conclusion.

## Initiative outline

1. **Organize by scientific question.** Begin in physics, chemistry, and mathematics. Name the underlying problem and link related attempts so readers can compare routes.
2. **Publish the failed check.** Record the route, assumptions, expected observation or threshold, actual observation, and evidence that lets someone inspect the discrepancy.
3. **Draw a bounded conclusion.** State what follows, what remains open, and which change of assumptions would justify trying the route again.
4. **Invite independent checks.** Credit the contributor, distinguish a submitted claim from an independently checked one, and keep corrections attached to the original discussion.
5. **Make the archive reusable.** Give records stable links and publish the same fields as JSON. Researchers and AI systems can retrieve the evidence with its scope and review history intact.

## Admission and scoring

[Try the physics demos](https://qianggao-lab.github.io/bootstrap-the-science/physics-demos.html). Test all 32 pairings of a quantum magnet against a numerical energy target, replay a tighter neutrino mass limit from KATRIN, reconstruct an EROS dark matter limit from a count of zero, and test a finite-box argument for a mass gap. Run `python3 docs/data/check_kagome.py` and `python3 docs/data/check_physics.py` to reproduce the checks offline.

Read the archive and pending submissions before starting a route. Acceptance requires a reproducible, nontrivial exclusion that goes beyond the closest archived result and relevant literature. Each record leads with the closure value and its baseline. For example, removing a misclassified candidate changes a survey estimate by the weight that candidate carried. Progress toward solving the full problem appears separately under its versioned milestone rubric. [Compare two microlensing closures](https://qianggao-lab.github.io/bootstrap-the-science/scoring.html#compare-closures).

## Launch and development

The opening collection contains a cited chemical-physics baseline and three original worked examples. The teaching records carry an explicit example designation. The chemistry baseline independently recalculates two published cluster energies from source coordinates and establishes the ordering with rigorous intervals. The first community milestone is a contributed attempt tied to a real research question, followed by an independent check. As multiple attempts accumulate around one question, the next milestone is a problem-level account of which routes have failed and which remain open.

## Initiator and contributors

**Qiang Gao** · Postdoctoral Associate, MIT Department of Physics. [qianggao@mit.edu](mailto:qianggao@mit.edu) · [Research homepage](https://qianggao-lab.github.io/qianggao.github.io/)

Qiang Gao proposed the archive, the requirement to review prior attempts, and scoring each route by its progress toward a solution. OpenAI Codex assisted with the website, worked examples, and reproducibility scripts.

Accepted attempts list their contributors and independent reviewers alongside the evidence. The mission page collects these credits by record. [Research contributors](https://qianggao-lab.github.io/bootstrap-the-science/mission.html#people) · [Repository contributors](https://github.com/qianggao-lab/bootstrap-the-science/graphs/contributors)

## Contributing

[Submit a failed result](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html). Choose an open problem, review its prior attempts, then use the form on that page. Include what failed, what your check newly rules out, and evidence someone can verify. Attach one file up to 1 MiB, paste a derivation, or link to larger evidence. No account or email address is required. Save the receipt after submission. The private inbox is capped at 25 MiB. See the [contributor guide](CONTRIBUTING.md) for review and attribution.

Researchers using Codex or Claude can review prior attempts, submit failed results, and file solution claims through the downloadable MCP server. A claim returns the website receipt and a single citation to all earlier attempts archived at filing. [Download and setup](https://qianggao-lab.github.io/bootstrap-the-science/connect.html).

## Run locally

Use Python 3.9 or newer. No third-party packages are required.

```sh
python3 docs/data/check_examples.py
python3 scripts/build.py
python3 -m http.server 8000 --directory docs
```

Visit http://localhost:8000. GitHub Pages serves the committed `docs/` directory from `main`. The [JSON catalog](docs/data/attempts.json) is the source for the archive rows and individual record pages. The [cluster check](docs/data/check_cluster.py) fetches the two coordinate files from the Cambridge Cluster Database when run. Run the builder after updating the catalogs and commit the rendered HTML with the change.

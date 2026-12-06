# Contributing to Bootstrap the Science

## Before starting a route

Choose an [open problem](https://qianggao-lab.github.io/bootstrap-the-science/#problems). Read its statement, the resolution criterion, every existing attempt, and the closest references. Check the public submission queue for work under review. If a record already excludes your route under the same assumptions, you can reproduce it and add your evidence to its discussion. If your conditions differ, write down that difference before beginning.

## Submit an attempt

Choose your open problem and review its earlier attempts before starting your route. When you have a new result, confirm that review and submit it on the problem page. [Choose a problem](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html).

The website accepts a short description of the failed check, what it newly excludes, and evidence. Paste text, link to evidence, or attach one file up to 1 MiB. Link larger files. Give your preferred public credit or write “Anonymous”. Only send material you agree may be published if accepted. Keep the receipt. The private inbox has a shared 25 MiB cap, including a small allowance for each record. If it is full, wait until space is available or use one of the other submission methods.

The problem page also offers these options.

- **GitHub.** Open the form for the selected problem, add a short title, and answer three questions. What did you try and which check failed? What does your result newly rule out compared with earlier work? How can someone verify it? Paste the evidence, attach a file, or link to code or data. Select **Create** to open a public review discussion.
- **Email.** Open the prepared draft addressed to Qiang Gao, add your answers and any attachments, and send from your email app. For webmail, send the same information to [qianggao@mit.edu](mailto:qianggao@mit.edu) with the problem ID in the subject. Name the contributors and specify what may be shared publicly.

Include any AI assistance and preferred credit. When a question is missing, the [problem proposal](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html#propose) can include the failed result and evidence in the same submission.

## Review and acceptance

Website submissions go to the [maintainer inbox](https://bootstrap-science-submissions.grassyheart8.chatgpt.site/review). Sign in as the project owner to read a result, download its evidence, and see the storage used. Move any accepted evidence to its permanent cited location before removing its inbox copy and freeing space. GitHub submissions enter public discussion directly. For website and emailed results, a maintainer opens a discussion using material the contributor has agreed to share and credits the original contributors. A maintainer and an independent checker compare it with the archive and relevant literature, test the evidence, and record their reasoning. Acceptance requires a reproducible, previously undocumented exclusion that changes a meaningful decision about the next route. A bounded exclusion may qualify. A bare timeout, an unchanged repeat, or a broader claim than the evidence supports needs revision. A stronger exclusion under weaker assumptions can qualify. Reproductions, corrections, and disputes belong with the existing record and receive attribution.

The primary score is **closure value**. Record the change under `impact` and its baseline, units, and assumptions under `impact_basis`. A correction to a measured quantity can be scored in its physical units. An exact counterexample can identify the family of claims it excludes. If the value has yet to be established, leave both fields absent. The record then displays “Not yet quantified.” Reviewers also record solution progress under the versioned milestone rubric, citing the evidence for the milestone reached. In the review data, `primary_score` identifies the closure value and `solution_progress` identifies the milestone. The original numeric `score` field carries the milestone for existing clients. [Scoring guide](https://qianggao-lab.github.io/bootstrap-the-science/scoring.html).

## Publish or correct a record

The catalogs are `docs/data/problems.json` and `docs/data/attempts.json`. Allocate a permanent ID and slug, preserve prior URLs, link the public issue, evidence, and review, and record credit. Worked examples are explicitly labeled. A community record requires independent review, a review link, a comparison with prior work, and evidence. Run `python3 scripts/build.py` to regenerate the HTML and GitHub forms. Review changes in a pull request. When new evidence changes an entry, keep its ID and document the correction in the discussion and Git history.

## Resolve a problem

File a claim through **Report a solution** on the open problem. The receipt gives the filing time and a single citation to the frozen bibliography. Cite that edition in the solution report and paper, and cite work you relied on directly at the relevant step. See the [authorship and attribution policy](https://qianggao-lab.github.io/bootstrap-the-science/authorship.html).

Claims enter the private maintainer inbox. The public claim list shows the time and bibliography while a claim is under review. Check the full resolution criterion and independent verification before changing the problem to `solved`. Record the solvers, source and review, and copy the 64-character edition identifier from the receipt’s bibliography URL into `solution.bibliography`. Rebuild and publish before clearing the reviewed claim from the inbox. All attempt records and frozen bibliographies stay at their original URLs. To refer someone else’s published solution for review, use the GitHub form for an already-published solution.

## Milestone revisions

Keep a published rubric immutable within a version. On revision, append the previous rubric to the problem’s `rubric_history`, increment its version, explain the change in a linked review, and keep existing record scores tied to their original version. A newly proposed route can have a rubric reviewed before scoring. Cross-problem comparisons have no defined interpretation.

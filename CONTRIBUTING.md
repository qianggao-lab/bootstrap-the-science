# Contributing to Bootstrap the Science

## Before starting a route

Choose an [open problem](https://qianggao-lab.github.io/bootstrap-the-science/#problems). Read its statement, the resolution criterion, every existing attempt, and the closest references. Check the public submission queue for work under review. If a record already excludes your route under the same assumptions, you can reproduce it and add your evidence to its discussion. If your conditions differ, write down that difference before beginning.

## Submit an attempt

Use [Submit a failed result](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html) to choose your open problem and review its earlier attempts and pending submissions. After confirming that review, choose either delivery method.

- **GitHub.** Open the form for the selected problem, add a short title, and answer three questions. What did you try and which check failed? What does your result newly rule out compared with earlier work? How can someone verify it? Paste the evidence, attach a file, or link to code or data. Select **Create** to open a public review discussion.
- **Email.** Open the prepared draft addressed to Qiang Gao, add your answers and any attachments, and send from your email app. For webmail, send the same information to [qianggao@mit.edu](mailto:qianggao@mit.edu) with the problem ID in the subject. Name the contributors and specify what may be shared publicly.

Include any AI assistance and preferred credit. When a question is missing, the [problem proposal](https://qianggao-lab.github.io/bootstrap-the-science/contribute.html#propose) can include the failed result and evidence in the same submission.

## Review and acceptance

GitHub submissions enter the public review queue directly. For emailed results, a maintainer opens a discussion using the material the contributor has agreed to share and credits the original contributors. A maintainer and an independent checker compare it with the archive and relevant literature, test the evidence, and record their reasoning in the issue. Acceptance requires a reproducible, previously undocumented exclusion that changes a meaningful decision about the next route. A bounded exclusion may qualify. A bare timeout, an unchanged repeat, or a broader claim than the evidence supports needs revision. A stronger exclusion under weaker assumptions can qualify. Reproductions, corrections, and disputes belong with the existing record and receive attribution.

Reviewers assign a progress score against the named version of the problem rubric, cite the highest milestone reached, and explain the next unmet requirement. If the route has no suitable rubric, mark it unscored. A score of zero is compatible with an important new exclusion. See the [scoring guide](https://qianggao-lab.github.io/bootstrap-the-science/scoring.html).

## Publish or correct a record

The catalogs are `docs/data/problems.json` and `docs/data/attempts.json`. Allocate a permanent ID and slug, preserve prior URLs, link the public issue, evidence, and review, and record credit. Worked examples are explicitly labeled. A community record requires independent review, a review link, a comparison with prior work, and evidence. Run `python3 scripts/build.py` to regenerate the HTML and GitHub forms. Review changes in a pull request. When new evidence changes an entry, keep its ID and document the correction in the discussion and Git history.

## Resolve a problem

Submit a solution or a published reference through the “Report a solution” link on an open problem. A maintainer checks the full problem statement, assumptions, evidence, and an independent verification before recording the resolution. Change the problem state to `solved`, record the solution, its source, and review, then rebuild. The problem leaves the open list, its attempt form is retired, and its records and reviews remain at their original URLs. Pending submissions remain in the public discussion history. The project can still correct an archived record.

## Milestone revisions

Keep a published rubric immutable within a version. On revision, append the previous rubric to the problem’s `rubric_history`, increment its version, explain the change in a linked review, and keep existing record scores tied to their original version. A newly proposed route can have a rubric reviewed before scoring. Cross-problem comparisons have no defined interpretation.

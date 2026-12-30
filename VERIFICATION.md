# How to check the record

Extract the whole archive. Run the commands from the folder containing this file. Python 3.9 or newer is sufficient. The verifier uses the standard library and reads files locally. Review any downloaded script before you run it.

### 1. Check the export

```sh
python3 verify.py
```

This checks SHA-256 digests, the 1,220 events in [timeline.jsonl](timeline.jsonl), the data in the offline viewer, the human messages, both endpoints, and patch counts. The release also supplies a separate SHA-256 digest for the ZIP. A digest can detect file changes after publication. It cannot establish authorship or completeness.

### 2. Compare the code to GitHub

```sh
git clone --no-checkout --single-branch --branch build-log-2026-12-30 https://github.com/Haoming9527/the-world-above.git world-history
python3 verify.py --repo world-history
```

Any local Git clone containing the [cutoff commit](https://github.com/Haoming9527/the-world-above/commit/02bcb867d44696544ac1dce7a2236f9150b2eb5a) and its ancestors also works. The checker compares the sequence, commit times, subjects, every path and blob ID, every text diff and each linked source excerpt. Git stores commit times to the second. The timeline uses committer time and retains Git order for ties. Git timestamps come from the repository and do not certify exact editing times.

The first commit is a snapshot. Each later diff compares with the preceding commit. File manifests preserve binary asset paths and object IDs to avoid redistributing large assets. The repository holds their contents. Text changes include source, tests, scripts, configuration and documentation. Line counts describe all included text changes.

### 3. Compare with the original recording

Only someone who already has the original local Codex session can run this additional check. Keep that file private.

```sh
python3 verify.py --session /path/to/original-session.jsonl
```

The session comparison reads completed user and visible assistant message events in order, stopping at the first exact “publish it” input. It normalizes one structured question and answer, removes three local screenshot paths and checks both usage-limit errors. The usage stop labels in the viewer summarize the errors. The original recording contains additional private data and is excluded from the download.

### Reading the code matches

A source match pairs an action timestamp with a file path and consecutive lines found verbatim both in a recorded action and in a public Git revision at or after that time. The match search checked source files and tests for blocks of 3–15 lines and 130–1,700 characters. It kept one long match per path per action and suppressed duplicate blocks for that path. The 607 excerpts cover 389 paths. All displayed code comes from Git. The optional local recording check confirms that each excerpt and path occurs in an action at the stated time.

A matching block may come from a proposed edit, a test or a reference to existing lines. Only commit diffs show changes recorded in Git. Adjacent messages give context and do not establish who wrote any particular line.

### Scope

The claim “one prompt” here means one creative brief for the world. The 23 follow-ups include a request to make the next review the last one. The export records the main conversation and does not enumerate individual sub-agent conversations. There is no provider signature authenticating the conversation. Git independently lets readers inspect the code history. Anyone can read the full list of human inputs and draw their own conclusion.

from __future__ import annotations

import re

from app.schemas import DisfluencyCandidate, TranscriptSegment

# Sorted longest-first for greedy longest-phrase matching on token boundaries
HESITATION_PHRASES = ("uh", "um", "ah", "er", "erm")
DISCOURSE_PHRASES = (
    "you know",
    "i mean",
    "kind of",
    "sort of",
    "basically",
    "actually",
    "literally",
    "like",
    "so",
)

ALL_PHRASES = sorted(
    [(p, "hesitation") for p in HESITATION_PHRASES]
    + [(p, "discourse_marker") for p in DISCOURSE_PHRASES],
    key=lambda item: len(item[0].split()),
    reverse=True,
)

_CLEAN_TOKEN_RE = re.compile(r"[^a-z0-9']+")


def _normalize_token(raw: str) -> str:
    return _CLEAN_TOKEN_RE.sub("", raw.lower()).strip("'")


def detect_disfluency_candidates(
    segments: list[TranscriptSegment],
) -> list[DisfluencyCandidate]:
    """
    Identify candidate hesitation fillers, discourse markers, and repeated starts
    using token boundaries and longest-phrase matching.
    Distinguishes candidates (especially meaningful 'like' and 'so') for user review.
    """
    candidates: list[DisfluencyCandidate] = []

    for seg in segments:
        words = seg.words
        if not words:
            continue

        tokens = [_normalize_token(w.word) for w in words]
        n = len(tokens)
        idx = 0

        while idx < n:
            matched = False

            # Longest phrase match first
            for phrase, category in ALL_PHRASES:
                parts = phrase.split()
                plen = len(parts)
                if idx + plen <= n and tokens[idx : idx + plen] == parts:
                    start_ms = words[idx].start_ms
                    end_ms = words[idx + plen - 1].end_ms
                    ctx_start = max(0, idx - 2)
                    ctx_end = min(n, idx + plen + 2)
                    context = " ".join(w.word for w in words[ctx_start:ctx_end]).strip()

                    # 'like' and 'so' are frequently meaningful; mark as candidate needing review
                    is_meaningful_risk = phrase in {"like", "so", "actually", "kind of", "sort of"}
                    candidates.append(
                        DisfluencyCandidate(
                            id=f"dis-{len(candidates) + 1}",
                            phrase=phrase,
                            category=category,  # type: ignore[arg-type]
                            start_ms=start_ms,
                            end_ms=end_ms,
                            needs_review=True,
                            dismissed=False,
                            context=(
                                f"{context} (verify if meaningful)"
                                if is_meaningful_risk
                                else context
                            ),
                        )
                    )
                    idx += plen
                    matched = True
                    break

            if matched:
                continue

            # Immediate token repetition (e.g., "we we", "the the")
            if idx + 1 < n and tokens[idx] and tokens[idx] == tokens[idx + 1]:
                ctx_start = max(0, idx - 1)
                ctx_end = min(n, idx + 3)
                context = " ".join(w.word for w in words[ctx_start:ctx_end]).strip()
                candidates.append(
                    DisfluencyCandidate(
                        id=f"dis-{len(candidates) + 1}",
                        phrase=f"{tokens[idx]} {tokens[idx + 1]}",
                        category="repetition",
                        start_ms=words[idx].start_ms,
                        end_ms=words[idx + 1].end_ms,
                        needs_review=True,
                        dismissed=False,
                        context=context,
                    )
                )
                idx += 2
                continue

            idx += 1

    return candidates

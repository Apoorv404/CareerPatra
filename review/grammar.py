"""Narrow grammar checks for résumé fragments. Never infer a completed task."""

import re
from typing import NamedTuple


class Correction(NamedTuple):
    note: str
    # None means the author must decide, even if Groq offers a replacement.
    replacement: str | None = None


# Restrict inflections to known verbs and the constructions below.
_BASES = """
    analyze analyse apply automate build check collect compare configure create
    debug deploy design develop display document evaluate export filter generate
    handle implement import improve index integrate maintain manage measure monitor
    optimize organise organize prepare process provide record reduce report review
    run send show sort support test track train update validate write
""".split()
_PAST = {"build": "built", "run": "ran", "send": "sent", "show": "showed", "write": "wrote"}


def past(verb: str) -> str:
    if verb.endswith("y"):
        return verb[:-1] + "ied"
    return _PAST.get(verb, verb.removesuffix("e") + "ed")


_PAST_TO_BASE = {past(verb): verb for verb in _BASES}
_PAST_OPENERS = set(_PAST_TO_BASE) | {"led", "made", "taught", "drove", "grew", "launched", "piloted"}
_SINGULAR_NOUNS = (
    r"app|application|dashboard|tool|script|website|portal|platform|service|"
    r"system|report|model|database|form|pipeline|feature|interface|API"
)


def grammar_correction(text: str) -> Correction | None:
    """Find one high-confidence correction. Keep every other character intact."""
    def change(match, group, replacement, reason):
        start, end = match.span(group)
        old = text[start:end]
        return Correction(f"Change “{old}” to “{replacement}” {reason}.",
                          text[:start] + replacement + text[end:])

    match = re.search(rf"\b(a|an) ({_SINGULAR_NOUNS})\b", text, re.I)
    if match:
        noun = match[2]
        article = "an" if noun[0].lower() in "aeiou" else "a"
        if match[1].lower() != article:
            return change(match, 1, article.capitalize() if match[1][0].isupper() else article,
                          f"before “{noun}”")
    match = re.match(rf"^(?:Built|Created|Designed|Developed|Wrote|Implemented) "
                     rf"((?:[A-Za-z+#.-]{{1,40}} )?({_SINGULAR_NOUNS})) (?:to|that|which|for|using)\b", text, re.I)
    if match and match[1].split()[0].lower() not in {
            "a", "an", "the", "our", "my", "your", "each", "one", "their", "this", "its", "his", "her", "every"}:
        first = match[1].split()[0]
        # Uncertain acronym pronunciations and mass nouns need human judgment.
        if not first.isupper() or first == "API":
            article = "an" if first[0].lower() in "aeiou" else "a"
            return change(match, 1, f"{article} {match[1]}", "to introduce the singular noun")
    match = re.search(rf"\b({_SINGULAR_NOUNS}) (?:that|which) ([a-z]+)\b", text, re.I)
    if match and match[2] in _BASES:
        verb = match[2]
        singular = "applies" if verb == "apply" else verb + ("es" if verb.endswith(("s", "x")) else "s")
        return change(match, 2, singular, f"to agree with the singular subject “{match[1]}”")
    match = re.search(r"\b(?:responsible for|assisted with|helped with) ([a-z]+) (?:a|an|the|our|their)\b", text, re.I)
    if match and match[1] in _BASES:
        verb = match[1]
        gerund = "running" if verb == "run" else verb.removesuffix("e") + "ing"
        return change(match, 1, gerund, "because a verb after this preposition takes the -ing form")
    match = re.search(r"\bto ([a-z]+) (?:a|an|the|our|their)\b", text, re.I)
    if match and match[1] in _PAST_TO_BASE:
        return change(match, 1, _PAST_TO_BASE[match[1]], "to use the base verb after “to”")
    # Keep potentially different timelines, subjects and objects for the writer to decide.
    match = re.match(r"^([A-Za-z]+) [^.;!?]+? and ([a-z]+) (?:a|an|the|our|their)\b", text)
    if match and match[1].lower() in _PAST_OPENERS and match[2] in _BASES:
        if not re.search(r"\b(?:to|can|could|should|would|will|must|that|which)\b", text[:match.start(2)], re.I):
            return Correction(f"If both actions are complete, pair “{match[1]}” with “{past(match[2])}”. "
                              f"If “{match[2]}” is ongoing, put it in a separate bullet.")
    match = re.search(r"\bI ((?:the|a|an|our|my) [\w -]{1,60}?) ([a-z]+)(?=[.!?]|$)", text)
    if match and match[2] in _PAST_OPENERS:
        return Correction(f"Put the verb before the object. Use “{match[2].capitalize()} {match[1]}” "
                          "and keep the surrounding context.")
    return None


def context_tip(text: str, peers: list[str]) -> str | None:
    """Keep timing and the purpose of a sample conditional on the author's intent."""
    first = text.strip().split()[0]
    tips = []
    recurring = re.search(r"\b(?:ongoing|currently|daily|weekly|monthly|quarterly|every (?:day|week|month))\b",
                          text, re.I)
    if first.lower() in _BASES and not recurring:
        other = next((line.strip().split()[0] for line in peers
                      if line.strip() and line.strip().split()[0].lower() in _PAST_OPENERS), None)
        if other:
            tips.append(f"If this work is complete, use “{past(first.lower()).capitalize()}” to match “{other}”. "
                        f"Keep “{first}” if it’s ongoing.")
    if re.match(r"^(?:evaluate[ds]?|assess(?:ed)?|test(?:ed)?|benchmark(?:ed)?|measure[ds]?)\b", text, re.I):
        sample = re.search(r"\bfor (\d[\d,]* (?:[\w-]+ ){0,4}(?:queries|samples|examples|cases|records|images))\b", text, re.I)
        if sample and len(sample[1]) <= 70:
            if first.lower() in _BASES and not tips and not recurring:
                tips.append(f"Use the past tense “{past(first.lower()).capitalize()}” for completed work. "
                            f"Keep “{first}” for ongoing work.")
            tips.append(f"If these were the test inputs, write “using {sample[1]}” instead of “for {sample[1]}”.")
    return " ".join(tips) or None


def structure_tip(text: str, evidence: str, feedback: str, proposed: str | None) -> str | None:
    """Preserve a grammar diagnosis without displaying an unverified rewrite."""
    if not evidence or evidence not in text or len(evidence) > 100:
        return None
    if proposed and " it " in text and text.replace(" it ", " that ", 1) == proposed:
        return "If the second clause describes the same thing, replace “it” with “that” to join the clauses."
    for pattern, instruction in [
        (r"run[- ]on|comma splice|independent clauses", "Separate the two clauses or join them with a conjunction."),
        (r"subject[- ]verb|agreement", "Match the verb to its subject in number."),
        (r"parallel|verb tenses?", "Use matching verb forms if the actions happened at the same time."),
        (r"word order|misplaced modifier", "Put the action before its object and keep modifiers next to what they describe."),
        (r"article|determiner", "Check whether the singular noun needs “a”, “an” or “the”."),
        (r"infinitive", "Use the base form of the verb after “to”."),
        (r"gerund", "Use the -ing form of the verb after the preposition."),
    ]:
        if re.search(rf"\b(?:{pattern})\b", feedback.replace("‑", "-"), re.I):
            return f"Check “{evidence}”. {instruction}"
    return None

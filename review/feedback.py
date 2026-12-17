"""Local checks for model output. These functions never call the provider."""

import re
import unicodedata
from collections import Counter

from .grammar import grammar_correction


# Keep units attached so "120 queries" cannot turn into "120%" or "120 users".
# Include common written quantities and multipliers, not just digits.
_QUANTITY = re.compile(
    r"(?:[$€£₹]\s*)?[+-]?\d+(?:[.,]\d+)*(?:\s*(?:%|×|x\b|percent\b|[kmb]\b))?"
    r"|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
    r"thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|"
    r"forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|"
    r"twice|half|double[ds]?|tripled?|quadrupled?|halved?|[a-z]+fold)\b"
)
_UNIT = re.compile(
    r"\s*(?:(?:manually (?:labelled|labeled|annotated)|integration|unit|first[- ]year|active)\s+)?"
    r"(?P<unit>ms|milliseconds?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|"
    r"kb|mb|gb|tb|users?|customers?|students?|requests?|queries|tests?|records?|"
    r"downloads?|points?|times|percent)\b"
)


def advice_quantities(text: str) -> Counter:
    # Punctuation terminology belongs only to feedback, never to an edit.
    return quantities(re.sub(r"\bdouble (?=commas?\b|spaces?\b|quotation marks?\b)", "", text, flags=re.I))


def quantities(text: str) -> Counter:
    normalized = unicodedata.normalize("NFKC", text).casefold().replace("‐", "-")
    values = Counter()
    for match in _QUANTITY.finditer(normalized):
        unit = _UNIT.match(normalized, match.end())
        value = match.group() + (unit["unit"] if unit else "")
        values[re.sub(r"\s+", "", value)] += 1
    return values


def normalized_words(text: str) -> str:
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", text).casefold()))


# Only equivalent wording can be applied directly. Changing a role, dropping
# "planned", or adding a result needs a fact check the editor cannot perform.
_REPEATED_WORD = re.compile(r"\b(and|or|the|an|a|of|for|to|in|with)\s+\1\b", re.I)
_COUNT_FILLER = re.compile(r"\beach and every one of (?:the )?(?=\d)", re.I)
_EQUIVALENTS = (
    (r"^(?:at the present time|currently)\s*,?\s*i am responsible for\b", "responsible for"),
    (r"\bin order to\b", "to"),
    (r"\bfor the purpose of\b", "for"),
    (r"\b(?:via the use of|through the use of|by means of)\b", "using"),
    (r"\butili[sz]ed\b", "used"),
    (r"\butili[sz]ing\b", "using"),
    (r"\bprovided assistance with\b", "helped with"),
    (r"\b(?:was )?responsible for the task of\b", "responsible for"),
    (r"\bwas responsible for\b", "responsible for"),
    (r"\bto be able to\b", "to"),
    (r"\beach and every\b", "each"),
)


def copyedit_tokens(text: str) -> list[str]:
    # Keep technical punctuation, e.g. C++, C# and .NET.
    words = " ".join(re.findall(r"\w+|[+#&/]|\.(?=\w)", unicodedata.normalize("NFKC", text).casefold()))
    for pattern, replacement in _EQUIVALENTS:
        words = re.sub(pattern, replacement, words)
    return [word for word in words.split() if word not in {"a", "an", "the"}]


# Accept inflection changes only inside these paired constructions. Stemming
# arbitrary words could silently change an action or an ownership qualifier.
_PURPOSE = re.compile(r"\bfor the purpose of (track|monitor|test|audit|check|review|report|record)ing\b", re.I)
_ASSIST = re.compile(r"\bprovided assistance with (catalogu?|sort|check|test|review|record|proofread)ing\b", re.I)


def equivalent_wording(original: str, replacement: str) -> bool:
    target = copyedit_tokens(replacement)
    if copyedit_tokens(original) == target:
        return True
    shorter = _PURPOSE.sub(r"to \1", original)
    shorter = _ASSIST.sub(lambda m: "helped " + m[1].lower().replace("catalogu", "catalog"), shorter)
    return shorter != original and copyedit_tokens(shorter) == target


def past_tense_opening(original: str, proposed: str) -> str | None:
    """Recognize a regular past-tense change to the opening action."""
    verb = re.match(r"([a-z]{2,40})\b", original.strip(), re.I)
    if verb and re.match(r"(?:you )?" + verb[1].lower().removesuffix("e") + r"ed\b", proposed, re.I):
        return verb[1]
    return None


_QUANTITY_CHANGE = "The edit changed a quantity or unit."


def rewrite_issue(original: str, replacement: str, category: str) -> str | None:
    """Explain a blocked edit without repeating any untrusted replacement text."""
    if category not in {"rewrite", "shorten"}:
        return "Only Rewrite and Shorten can offer edits."
    removed = len(original.split()) - len(replacement.split())
    # Reduce only adjacent duplicate function words in the source. Repeated
    # numbers, negations and names can be meaningful and must survive.
    if _REPEATED_WORD.search(replacement):
        return "The suggested edit repeats a word."
    if removed > 0 and not _REPEATED_WORD.search(original):
        # The equivalence check ignores articles, but dropping “the” alone
        # doesn't justify a shorter, less natural bullet.
        def without_articles(text):
            return [w for w in normalized_words(text).split() if w not in {"the", "a", "an"}]
        if without_articles(original) == without_articles(replacement):
            return "The edit only removed an article or changed spacing."
    fix = grammar_correction(original) if category == "rewrite" else None
    exact_grammar_fix = fix and fix.replacement == replacement
    original = _REPEATED_WORD.sub(r"\1", original)
    original = _COUNT_FILLER.sub("all ", original)
    replacement = _COUNT_FILLER.sub("all ", replacement)
    if quantities(replacement) != quantities(original):
        return _QUANTITY_CHANGE
    if len(replacement) > 600:
        return "The proposed edit exceeds the 600-character limit."
    # Permit an inflection or a missing article only when the entire proposal
    # matches the independently computed correction, with no other changes.
    if exact_grammar_fix:
        return None
    if category == "shorten" and removed < 1:
        return "The proposed edit didn’t reduce the word count."
    if removed < 0:
        return "The proposed rewrite added words."
    if not equivalent_wording(original, replacement):
        if verb := past_tense_opening(original, replacement):
            return (f"The edit changed “{verb}” to past tense. Keep the present tense for ongoing work. "
                    "Use past tense only if the work is complete.")
        return "The edit went beyond a simple wording change. Check that it preserves your role and the original facts."
    return None


def safe_rewrite(original: str, replacement: str, category: str = "rewrite") -> bool:
    return rewrite_issue(original, replacement, category) is None


_OUTCOME = re.compile(
    r"\b(?:increased|boosted|grew|reduced|improved|decreased|saved|accelerated|"
    r"achieved|eliminated|drove|generated|raised|gained|cut|led to|resulted in|"
    r"led|owned|spearheaded|managed|collected|gathered|redesign|redesigned|"
    r"implemented|designed|produced|authored|launched|shipped|delivered|enhanced|"
    r"improves|streamline[ds]?|boosts|accelerates|increases|reduces|saves|"
    r"diversity|adoption|satisfaction|real[- ]world validation|validated|the improvement|the gains|the success|"
    r"improving|increasing|reducing|boosting|gathering|collecting)\b", re.I
)


def unsupported_outcome(text: str, source: str) -> bool:
    """Catch new claims even in commentary, outside the editable text."""
    if re.search(r"\bleadership\b", text, re.I) and not re.search(r"\b(leadership|led|managed|headed)\b", source, re.I):
        return True
    if quantities(source) and re.search(r"\b(?:lacks?|missing|no)\s+(?:\w+\s+){0,2}metrics\b", text, re.I):
        return True
    # Ignore only the editorial verb in a wording instruction. Inspect the
    # rest of the sentence for claims even when the opening is legitimate.
    if re.search(r"\b(?:wording|sentence|bullet|punctuation|duplicated?|typo|grammar|comma|conjunction)\b", text, re.I):
        text = re.sub(
            r"\b(?:improves?|improving|improved)\s+(?=(?:the )?(?:bullet['’]s |sentence['’]s )?readability\b)"
            r"|\bstreamline\s+(?=(?:the )?(?:wording|sentence|bullet|list)\b)",
            "", text, flags=re.I,
        )
    source = " " + normalized_words(source) + " "
    return any(f" {normalized_words(m.group())} " not in source for m in _OUTCOME.finditer(text))


def without_examples(text: str) -> str:
    # An illustrative tool or score can look like a recommendation to claim it.
    # Only drop standalone parentheticals. Validate the remaining advice as usual.
    return re.sub(r" +\((?:e\.g\.,?|for example,?) [^()]*\)(?=[., ]|$)", "", text, flags=re.I)


def clean_feedback(text: str) -> str:
    """Drop scaffolding around quotations, preserving the actual advice."""
    text = without_examples(text.strip())
    text = re.sub(r"^the (?:phrase|term|statement) (?=[“‘\"'])", "", text, flags=re.I)
    return re.sub(r"[.;]\s*[“‘\"'][^.;\n]{1,100}[”’\"'] is the evidence phrase\.?$", ".", text, flags=re.I)


def asks_for_known_detail(advice: str, original: str, detail: str) -> bool:
    request = re.search(r"\b(?:specify|add|name|mention|identify|include|which|what|how many|state|list)\b", advice)
    if not request:
        return False
    requested = advice[request.start():]
    if detail and re.search(r"\b(?:programming languages?|language used|frameworks?|technology|technologies|tech stack|tools? used)\b", requested):
        return True
    if quantities(original) and re.search(r"\b(?:how many|participant count|number of participants|sample size)\b", requested):
        return True
    if re.search(r"\b(?:tests?|coverage)\b.+\b(?:for|covering|across)\b", original, re.I):
        if re.search(r"\b(?:(?:which|what) (?:features|flows)|test scope|what was tested|flows tested)\b", requested):
            return True
    if re.search(r"\d+\s*% (?:by|through|using)\b", original, re.I):
        if re.search(r"\b(?:how (?:did you|you) (?:reduce|improve|achieve)|what method|the method used)\b", requested):
            return True
    return False


_PARTICIPATION = re.compile(
    r"^(?:i )?(worked on|contributed to|helped with|assisted with|participated in|"
    r"(?:was )?involved in|(?:was )?part of|(?:was )?a member of)\s+(.+)", re.I
)


def contribution_gap(text: str) -> str | None:
    """Flag short participation statements that name only a group or object."""
    match = _PARTICIPATION.match(" ".join(text.split()).rstrip(".!?"))
    if not match:
        return None
    opening, subject = match.groups()
    if (len(subject.split()) > 8 or re.search(r"[,;:]|\b(?:by|through|where|including|using|and (?:I|\w+ed))\b", subject, re.I)
            or re.search(r"\d", subject)):
        return None
    # "Helped with proofreading manuals" names a task. "The training team"
    # and "improving the product" alone still leave the contribution unclear.
    if re.match(r"(?!(?:improving|supporting)\b)\w+ing\b", subject, re.I) and not re.search(
        r"\b(?:team|group|committee)$", subject, re.I
    ):
        return None
    topic = f"“{subject[:90]}”"
    if opening.lower() in {"helped with", "assisted with"}:
        return f"Name the task you handled for {topic} while preserving your supporting role."
    if opening.lower() == "contributed to":
        return f"Which part of {topic} did you handle? Replace “{opening}” with that task."
    if "part of" in opening.lower() or "member of" in opening.lower():
        return f"Membership in {topic} leaves your role unclear. Lead with the task you handled."
    return f"Replace “{opening}” with your specific task on {topic}."


def explains_substitution(feedback: str, original: str, category: str) -> bool:
    """Allow independent advice about a known substitution even if the full edit failed."""
    hint = copyedit_hint(original)
    if not hint or hint[0] != category:
        return False
    for pattern, substitute in _EQUIVALENTS:
        match = re.search(pattern, original, re.I)
        if match:
            before = normalized_words(match[0])
            return normalized_words(feedback) in {
                f"replace {before} with {substitute}",
                f"use {substitute} instead of {before}",
                f"use {substitute} in place of {before}",
            }
    return False


def specific_feedback(feedback: str, evidence: str, original: str, seen: set[str], detail: str,
                      category: str, replacement: str = "") -> bool:
    if category == "keep" and (copyedit_hint(original) or past_tense_opening(original, feedback)):
        return False
    if category in {"rewrite", "shorten"} and (contribution_gap(original) or (
            not replacement and not explains_substitution(feedback, original, category))):
        # A topical comment alone cannot establish a writing problem.
        # Independently identifiable corrections are handled by editing_tip.
        return False
    if category == "keep" and re.match(r"^(?:notes|describes|indicates|summari[sz]es|states)\b", feedback, re.I):
        return False
    if category == "keep" and re.search(
        r"\?|\b(?:add|expand|include|explain|specify|clarify|describe|rewrite|shorten|consider|replace)\b",
        feedback, re.I,
    ):
        return False
    key = normalized_words(feedback)
    phrase = normalized_words(evidence)
    source = normalized_words(original)
    # A single word can locate a typo when the cited punctuation occurs
    # immediately after that exact word. Do not accept unrelated singletons.
    comma = (category == "rewrite" and ",," in original
             and re.search(rf"\b{re.escape(phrase)}\s*,,", original, re.I)
             and re.search(r"\b(?:double|extra|duplicate|repeated) comma\b", key))
    if not phrase or (len(phrase.split()) < 2 and len(source.split()) > 1 and not comma):
        return False
    if f" {phrase} " not in f" {source} ":
        return False
    if key in seen or not advice_quantities(feedback) <= quantities(original) or unsupported_outcome(feedback, original):
        return False
    # Quoting a different phrase must not disguise a recycled generic request.
    instruction = " ".join(f" {key} ".replace(f" {phrase} ", " ").split())
    # A verified edit can be explained in very few words. Only relax length
    # and overlap when the advice identifies the actual change.
    removed_phrase = (replacement and phrase not in normalized_words(replacement)
                      and re.match(r"^(?:remove|delete|drop|replace|trim|omit|shorten|change|use)\b", key))
    trims_intro = (removed_phrase and source.startswith(phrase)
                   and re.search(r"\b(?:introductory|opening|initial) (?:phrase|words?|clause)\b", key))
    direct_edit = removed_phrase and (phrase in key or trims_intro)
    if not direct_edit and (len(instruction.split()) < 4 or instruction in seen):
        return False
    # Near-identical requests can differ only in their project names.
    gap = contribution_gap(original) if category == "missing_context" else None
    if gap:
        opening = re.sub(r"\b(exact|precise)\b", "specific", key).split()[:2]
        if opening and opening[0] in {"what", "which", "how"}:
            opening = opening[:1]
        question_start = "opening:" + " ".join(opening)
        if question_start in seen:
            return False
    if re.search(r"\b(?:quantify (?:the |your )?impact|add metrics|what measurable result)\b", instruction):
        return False
    if asks_for_known_detail(key, original, detail):
        return False
    if "no change needed" in key or "if not already" in key or "evidence phrase" in key:
        return False
    common = {"the", "for", "and", "how", "what", "your", "you", "using", "this", "that",
              "which", "with", "from", "have", "work", "worked", "built",
              "project", "team", "developed", "created", "result", "results", "impact", "metrics"}
    words = set(source.split()) & set(key.split())
    duplicate = _REPEATED_WORD.search(original)
    mentions_duplicate = (category == "rewrite" and duplicate and re.search(
        rf"\b(?:duplicated?|repeated|extra) (?:word |article |conjunction )?{duplicate[1].casefold()}\b", key))
    case_only = (replacement and replacement == original[:1].upper() + original[1:])
    mentions_case = (category == "rewrite" and original[:1].islower()
                     and re.search(r"\b(?:lowercase|capitali[sz]e|capital letter)\b", key)
                     and (source.split()[0] in words or (case_only and "first word" in key)))
    if not (direct_edit or comma or mentions_duplicate or mentions_case or any(len(w) >= 3 and w not in common for w in words)):
        return False
    if gap:
        seen.add(question_start)
    seen.update((key, instruction))
    return True


def preserve_opening_case(original: str, replacement: str) -> str:
    """Restore sentence case only on a known substitution at the very start."""
    if original[:1].isupper() and replacement[:1].islower():
        for pattern, substitute in _EQUIVALENTS:
            if replacement.startswith(substitute + " ") and re.match(pattern, original, re.I):
                return replacement[0].upper() + replacement[1:]
    return replacement


def edit_description(original: str, replacement: str, feedback: str, category: str) -> str:
    """Make vague commentary precise using only an already verified edit."""
    if explains_substitution(feedback, original, category):
        return feedback
    before, after = original.split(), replacement.split()
    start = 0
    while start < min(len(before), len(after)) and before[start] == after[start]:
        start += 1
    before, after = before[start:], after[start:]
    while before and after and before[-1] == after[-1]:
        before.pop()
        after.pop()
    old, new = " ".join(before), " ".join(after)
    # Keep a grounded explanation that already identifies the correction.
    if re.search(r"\b(?:double comma|duplicat\w*|repeated|capitali[sz]\w*)\b", feedback, re.I):
        return feedback
    if old and old.casefold() in feedback.casefold() and re.search(
            r"\b(?:use|replace|prefer|swap|change|remove|drop|delete|omit|cut)\b", feedback, re.I) and (
            (new and new.casefold() in feedback.casefold()) or
            (not new and re.search(r"\b(?:remove|drop|delete|omit|cut)\b", feedback, re.I))):
        return feedback
    if len(old) + len(new) > 350:
        # Widely separated fixes can put most of a long bullet inside the diff.
        return f"Compare the revised wording starting at word {start + 1}, beginning with “{old[:65]}…”."
    if not old:
        return f"Insert “{new}” at word {start + 1}."
    if new:
        return f"Replace “{old}” with “{new}”."
    return f"Remove “{old}”."


def wording_substitute(text: str) -> str | None:
    """Only suggest a replacement from the validator's fixed equivalents."""
    if _REPEATED_WORD.search(text) or ",," in text:
        return None
    if _COUNT_FILLER.search(text):
        return "all"
    for pattern, substitute in _EQUIVALENTS:
        if re.search(pattern, text, re.I):
            return substitute
    return None


def copyedit_hint(text: str) -> tuple[str, str] | None:
    """Suggest a category without adding any résumé text to the system prompt."""
    if gap := contribution_gap(text):
        return "missing_context", gap
    if match := _REPEATED_WORD.search(text):
        return "rewrite", f"Remove the repeated “{match[1]}”."
    if ",," in text:
        return "rewrite", "Replace the double comma with a single comma."
    if _COUNT_FILLER.search(text):
        return "shorten", "Replace “each and every one of” before the count with “all”."
    if re.search(r"\bprovided assistance with\b", text, re.I):
        return "shorten", "Replace “provided assistance with” with “helped with” to preserve your supporting role."
    if re.search(r"\bfor the purpose of\b", text, re.I):
        return "shorten", "Replace “for the purpose of” with “for” to preserve the reason for the work."
    if re.match(r"^(?:at the present time|currently)\s*,?\s*i am responsible for\b", text, re.I):
        return "shorten", "Start with “Responsible for” to keep the ongoing duty clear."
    for pattern, replacement in _EQUIVALENTS:
        if match := re.search(pattern, text, re.I):
            category = "shorten" if len(match[0].split()) > len(replacement.split()) else "rewrite"
            return category, f"Use “{replacement}” in place of “{match[0]}” for simpler wording."
    if re.match(r"^(?:the|[a-z]+ed)\s", text):
        return "rewrite", "Capitalize the opening word for consistent bullet formatting."
    return None


def editing_tip(text: str, rejected_category: str | None = None, issue: str | None = None) -> tuple[str, str]:
    """Return a category and read-only note without guessing at missing facts."""
    line = " ".join(text.split()).rstrip(".!?")

    def quote(fragment):
        return "“" + (fragment[:90].rsplit(" ", 1)[0] + "…" if len(fragment) > 90 else fragment) + "”"

    if hint := copyedit_hint(line):
        return hint
    # A model label is not evidence that the original needs editing.
    if rejected_category in {"rewrite", "shorten"} and issue == _QUANTITY_CHANGE:
        return "keep", f"{issue} Preserve the original figures in {quote(line)}."
    if rejected_category == "rewrite" and issue and "past tense" in issue:
        return "keep", issue
    if match := re.match(r"(.+?\d+(?:\.\d+)?%)\s+(?:by|through|using)\s+(.+)", line, re.I):
        return "keep", f"The result in {quote(match[1])} is backed by a specific method, {quote(match[2])}."
    if match := re.match(r"(?:trained|taught|coached) (\d+ .+?) to (.+)", line, re.I):
        return "keep", f"{quote(match[1])} shows the audience size, and {quote(match[2])} names the skill taught."
    if match := re.search(r"\bwith (\d+ .+?) across (.+)", line, re.I):
        return "keep", f"{quote(match[1])} gives the scale and {quote(match[2])} shows the scope."
    if match := re.match(r"(.+?\d+\s+.+?)\s+(?:for|covering|across)\s+(.+)", line, re.I):
        return "keep", f"{quote(match[1])} and {quote(match[2])} show scale and scope together."
    if match := re.search(r"\b(?:for|against|using) (\d+ .+)", line, re.I):
        return "keep", f"{quote(match[1])} makes the scale of the work clear."
    if match := re.search(r"\bthat (.+?) by (.+)", line, re.I):
        return "keep", f"{quote(match[1])} names the function and {quote(match[2])} explains how it works."
    if match := re.search(r"\b(against|across|for|to)\s+(.+)", line, re.I):
        return "keep", f"Keep {quote(match[2])} for context without lengthening the bullet."
    if match := re.search(r"\b(?:that|with|using|by|through)\s+(.+)", line, re.I):
        return "keep", f"{quote(match[1])} already gives a concrete detail about the work."
    if len(line.split()) < 2:
        return "missing_context", f"Pair {quote(line)} with a brief action or object to make your role clear."
    return "keep", f"Keep {quote(line)} concise. No additional claim is needed."

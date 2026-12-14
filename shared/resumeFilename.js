export function resumeFilename(name) {
  const parts = name.normalize('NFC').split(/\s+/)
    .map(part => part.replace(/[^\p{L}\p{M}\p{N}'’-]/gu, ''))
    .filter(part => /[\p{L}\p{N}]/u.test(part))
  const names = parts.length > 1 ? [parts[0], parts.at(-1)] : parts
  // Keep both names and the suffix within 255 bytes even for four-byte characters.
  const prefix = names.map(part => Array.from(part).slice(0, 30).join(''))
  return [...prefix, 'Resume'].join('_') + '.pdf'
}

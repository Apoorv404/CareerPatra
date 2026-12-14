import test from 'node:test'
import assert from 'node:assert/strict'
import { resumeFilename } from '../../shared/resumeFilename.js'

test('PDF names use the first and last names when available', () => {
  assert.equal(resumeFilename('  Isha   Patil '), 'Isha_Patil_Resume.pdf')
  assert.equal(resumeFilename('Isha M. Patil'), 'Isha_Patil_Resume.pdf')
  assert.equal(resumeFilename('Apoorv'), 'Apoorv_Resume.pdf')
  assert.equal(resumeFilename('  '), 'Resume.pdf')
  assert.equal(resumeFilename('अपूर्व पाटील'), 'अपूर्व_पाटील_Resume.pdf')
})

test('PDF names exclude unsafe characters and fit common filename limits', () => {
  assert.equal(resumeFilename('Ana-Maria / O’Neil:*?'), 'Ana-Maria_O’Neil_Resume.pdf')
  assert.equal(resumeFilename('../ \\ <>'), 'Resume.pdf')
  assert.ok(Buffer.byteLength(resumeFilename('𐐀'.repeat(100) + ' ' + '𐐀'.repeat(100))) <= 255)
})

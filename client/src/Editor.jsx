import { useLayoutEffect, useState } from 'react'
import {
  ArrowDown, ArrowUp, BriefcaseBusiness, ChevronDown, CodeXml, Eye, EyeOff,
  Award, FileText, FolderOpen, GraduationCap, Plus, Trash2, Trophy, UserRound, X,
} from 'lucide-react'
import { bullet, entry, section, scoreTypes, skillCategories, skillCategory } from '../../shared/draft.js'
import { addSkillCategory, moveSection, remove, replace, webLink } from './draft'
import { ProfileEditor } from './SocialLinks'
import ReorderList from './ReorderList'
import ReadinessScore from './ReadinessScore'
import { educationDates, scoreValue } from './education'
import { contactExample, examples } from './examples'

const icons = {
  education: GraduationCap, experience: BriefcaseBusiness, projects: FolderOpen,
  skills: CodeXml, custom: FileText,
  certifications: Award, awards: Trophy,
}

function Tool({ label, icon: Icon, ...props }) {
  return <button className="tool" aria-label={label} title={label} {...props}><Icon /></button>
}

function Field({ label, value, change, ...props }) {
  return <label>{label}<input {...props} value={value} onChange={e => change(e.target.value)} /></label>
}

function UrlField({ id, value = '', change, label, placeholder }) {
  const invalid = value.trim() && !webLink(value)
  return <div>
    <Field id={id} type="url" label={label} placeholder={placeholder} value={value} change={change}
      aria-invalid={Boolean(invalid)} />
    {invalid && <small className="danger">Enter a web address such as {placeholder}.</small>}
  </div>
}

const scoreExamples = { GPA: '3.8', CGPA: examples.education.score, Percentage: '93.60' }

const linkLabels = {
  certifications: 'Credential URL',
  projects: 'Project URL',
  awards: 'Award URL',
}

function EducationFields({ item, update }) {
  const example = examples.education
  const dates = educationDates(item)
  const scoreType = item.scoreType ?? 'GPA'
  const percentage = scoreType === 'Percentage'
  const changeDates = changes => update({ ...item, dates: '', ...dates, ...changes })
  return <div className="fields">
    <Field id={item.id + '-title'} label="Institution" value={item.title} placeholder={example.title}
      change={title => update({ ...item, title })} />
    <Field label="Location" value={item.location ?? ''} placeholder={example.location}
      change={location => update({ ...item, location })} />
    <Field id={item.id + '-detail'} label="Degree type" value={item.detail} placeholder={example.detail}
      change={detail => update({ ...item, detail })} />
    <Field label="Field of study" value={item.fieldOfStudy ?? ''} placeholder={example.fieldOfStudy}
      change={fieldOfStudy => update({ ...item, fieldOfStudy })} />
    <Field label="Start month / year" value={dates.startDate} placeholder={example.startDate}
      change={startDate => changeDates({ startDate })} />
    <Field id={item.id + '-graduation'} label="Graduation month / year" value={dates.graduationDate} placeholder={example.graduationDate}
      change={graduationDate => changeDates({ graduationDate })} />
    <label>Score type
      <select value={scoreType} onChange={e => update({ ...item, scoreType: e.target.value })}>
        {scoreTypes.map(type => <option key={type}>{type}</option>)}
      </select>
    </label>
    <label>Score
      <span className="score-input">
        <input inputMode="decimal" value={item.score ?? ''} placeholder={scoreExamples[scoreType]}
          onChange={e => update({ ...item, score: scoreValue(e.target.value) })} />
        {percentage && <span aria-hidden="true">%</span>}
      </span>
    </label>
  </div>
}

function ExperienceFields({ item, update }) {
  const example = examples.experience
  return <div className="fields">
    <Field id={item.id + '-detail'} label="Organisation" value={item.detail} placeholder={example.detail}
      change={detail => update({ ...item, detail })} />
    <Field id={item.id + '-title'} label="Position" value={item.title} placeholder={example.title}
      change={title => update({ ...item, title })} />
    <Field id={item.id + '-location'} label="Location" value={item.location ?? ''} placeholder={example.location}
      change={location => update({ ...item, location })} />
    <Field id={item.id + '-dates'} label="Duration" value={item.dates} placeholder={example.dates}
      change={dates => update({ ...item, dates })} />
  </div>
}

const skillHints = {
  'Programming Languages': 'Python, Java, SQL',
  'Libraries/Frameworks': 'Flask, React, NumPy',
  'Tools / Platforms': 'Linux, Git, Docker',
  Databases: 'PostgreSQL, MongoDB',
}

function SkillOptions({ entries, add }) {
  const used = new Set(entries.map(item => skillCategory(item.title)))
  const available = skillCategories.filter(title => !used.has(title))
  if (!available.length) return null
  return <div className="skill-options" role="group" aria-label="Optional skill categories">
    <span>Optional categories</span>
    {available.map(title => <button key={title} onClick={() => add(title)}>
      <Plus aria-hidden="true" />{title}
    </button>)}
  </div>
}

function EntryFields({ item, kind, update }) {
  if (kind === 'education') return <EducationFields item={item} update={update} />
  if (kind === 'experience') return <ExperienceFields item={item} update={update} />
  const skills = kind === 'skills'
  const example = examples[kind]
  const titles = { skills: 'Category', certifications: 'Certification name', awards: 'Honour or award' }
  const detailLabels = { projects: 'Technologies',
    skills: 'Skills', certifications: 'Issuer', awards: 'Awarding organisation' }
  return <div className="fields">
    <Field id={item.id + '-title'} className={skills ? 'wide' : undefined}
      label={titles[kind] || 'Title'} value={item.title} placeholder={example?.title}
      change={title => update({ ...item, title })} />
    {!skills && <Field id={item.id + '-dates'} label="Dates" value={item.dates} placeholder={example?.dates}
      change={dates => update({ ...item, dates })} />}
    <Field id={item.id + '-detail'} className="wide" label={detailLabels[kind] || 'Details'} value={item.detail}
      placeholder={(skills && skillHints[skillCategory(item.title)]) || example?.detail}
      change={detail => update({ ...item, detail })} />
    {linkLabels[kind] && <UrlField id={item.id + '-url'} label={linkLabels[kind] + ' (optional)'} value={item.url}
      placeholder={example?.url} change={url => update({ ...item, url })} />}
  </div>
}

function EntryEditor({ item, kind, index, update, onDelete }) {
  const example = examples[kind]
  const setBullets = bullets => update({ ...item, bullets })
  return <div className="entry-form">
    <div className="row">
      <strong>Entry {index + 1}</strong>
      <Tool icon={Trash2} label={'Delete entry ' + (index + 1)} onClick={onDelete} />
    </div>
    <EntryFields item={item} kind={kind} update={update} />
    {item.bullets.map((point, i) =>
      <div className="point" key={point.id}>
        <textarea id={point.id + '-text'} aria-label={'Bullet ' + (i + 1)} rows="2" value={point.text} placeholder={example?.bullet}
          onChange={e => setBullets(replace(item.bullets, { ...point, text: e.target.value }))} />
        <Tool icon={X} label={'Delete bullet ' + (i + 1)} onClick={() => setBullets(remove(item.bullets, point.id))} />
      </div>
    )}
    <button id={item.id + '-add-bullet'} className="link" onClick={() => setBullets([...item.bullets, bullet()])}><Plus />Add bullet</button>
  </div>
}

function Toggle({ icon: Icon, name, open, toggle }) {
  return <button className="toggle" aria-expanded={open} onClick={toggle}>
    <span className="badge"><Icon /></span><span>{name}</span>
  </button>
}

const contactFields = {
  name: 'Full name', title: 'Professional title', location: 'Location', email: 'Email', phone: 'Phone',
}

export default function Editor({ draft, change, signedIn }) {
  const [expanded, expand] = useState('contact')
  const [target, setTarget] = useState(null)
  const { contact, sections } = draft
  const editContact = changes => change({ ...draft, contact: { ...contact, ...changes } })
  const setSections = sections => change({ ...draft, sections })
  const toggle = id => expand(expanded === id ? null : id)

  useLayoutEffect(() => {
    if (!target) return
    const control = document.getElementById(target.id)
    control?.focus({ preventScroll: true })
    control?.scrollIntoView({ block: 'center' })
  }, [target])

  function addSection() {
    const added = section()
    setSections([...sections, added])
    expand(added.id)
  }

  return <div className="editor">
    <div className={'row editor-heading' + (signedIn ? ' with-score' : '')}>
      <h1>Resume editor</h1>
      {signedIn && <ReadinessScore draft={draft} onJump={next => {
        expand(next.sectionId)
        setTarget({ ...next })
      }} />}
    </div>
    <div className="card">
      <div className="bar">
        <Toggle icon={UserRound} name="Contact details" open={expanded === 'contact'} toggle={() => toggle('contact')} />
        <Tool icon={ChevronDown} label="Toggle contact details" onClick={() => toggle('contact')} />
      </div>
      {expanded === 'contact' && <div className="fields content">
        {Object.entries(contactFields).map(([key, label]) =>
          <Field key={key} id={'contact-' + key} label={label} value={contact[key] ?? ''} placeholder={contactExample[key]}
            className={key === 'location' ? 'wide' : undefined}
            change={value => editContact({ [key]: value })} />
        )}
        <ProfileEditor links={contact.links} showIcons={contact.showSocialIcons} editContact={editContact} />
      </div>}
    </div>
    <div className="row sections-heading">
      <h2>Sections</h2>
      <button className="link" onClick={addSection}><Plus />Add section</button>
    </div>
    <ReorderList items={sections} onChange={setSections} rowClass="card" getName={s => s.name || 'Untitled section'}>
    {(s, i, handle) => {
      const open = expanded === s.id
      const name = s.name || 'Untitled section'
      const patch = changes => setSections(replace(sections, { ...s, ...changes }))
      return <>
        <div className={'bar' + (s.visible ? '' : ' muted')}>
          {handle}
          <Toggle icon={icons[s.kind] || FileText} name={name} open={open} toggle={() => toggle(s.id)} />
          <Tool icon={ArrowUp} label={'Move ' + name + ' up'} disabled={i === 0}
            onClick={() => setSections(moveSection(sections, s.id, -1))} />
          <Tool icon={ArrowDown} label={'Move ' + name + ' down'} disabled={i === sections.length - 1}
            onClick={() => setSections(moveSection(sections, s.id, 1))} />
          <Tool id={s.id + '-visibility'} icon={s.visible ? Eye : EyeOff} label={(s.visible ? 'Hide ' : 'Show ') + name}
            onClick={() => patch({ visible: !s.visible })} />
          <Tool icon={ChevronDown} label={'Toggle ' + name} onClick={() => toggle(s.id)} />
        </div>
        {open && <div className="content">
          <Field id={s.id + '-name'} label="Section name" value={s.name} placeholder="Positions of Responsibility" change={name => patch({ name })}
            autoFocus onFocus={e => e.target.select()} />
          {s.kind === 'skills' && <SkillOptions entries={s.entries} add={title => {
            const { added, entries } = addSkillCategory(s.entries, title)
            patch({ entries })
            setTarget({ id: added.id + '-detail' })
          }} />}
          {s.entries.map((item, index) =>
            <EntryEditor key={item.id} item={item} kind={s.kind} index={index}
              update={updated => patch({ entries: replace(s.entries, updated) })}
              onDelete={() => patch({ entries: remove(s.entries, item.id) })} />
          )}
          <div className="row">
            <button id={s.id + '-add'} className="link" onClick={() => {
              const added = entry()
              if (s.kind === 'education') added.scoreType = 'CGPA'
              patch({ entries: [...s.entries, added] })
            }}><Plus />Add entry</button>
            {s.kind === 'custom' && <button className="danger" onClick={() => {
              if (window.confirm('Delete this section and its entries?')) setSections(remove(sections, s.id))
            }}>Delete section</button>}
          </div>
        </div>}
      </>
    }}
    </ReorderList>
  </div>
}

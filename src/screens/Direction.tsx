import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useFeedback } from '../components/Feedback';
import { useRepository } from '../data/repository';
import { Button } from '../components/ui/button';
import { Dialog } from '../components/ui/dialog';
import { Select } from '../components/ui/select';
import { CourseTable, StaffingCard, Filters, useCourseFilters } from '../components/Planning';
import { NotFound } from './NotFound';
import { usePrototypeVersion } from '../lib/version';
export function Direction() {
  const { id } = useParams(); const { db, update } = useRepository(); const filters = useCourseFilters(true);
  const feedback = useFeedback();
  const version = usePrototypeVersion();
  const direction = db.directions.find(d => d.id === id);

  const courses = filters.courses.filter(c => c.directionIds.includes(id || "")); const [courseQuery, setCourseQuery] = useState(''); const visibleCourses = courses.filter(course => course.name.toLowerCase().includes(courseQuery.toLowerCase())); const [editingTeam, setEditingTeam] = useState(false); const [team, setTeam] = useState(direction?.team || {});
  if (!direction) return <NotFound/>;
  return <div className="direction-page"><h1>{direction.name}</h1><p className="subtitle">{courses.length} курсов</p><Filters filters={filters}/><div className="dashboard-row"><StaffingCard courseIds={courses.map(c => c.id)} filters={{ positionTypes: filters.params.getAll('positionType'), employmentTypes: filters.params.getAll('employmentType'), roles: filters.params.getAll('role') }}/><section className="summary-card product-team"><div className="card-title">Продуктовая команда <Button variant="ghost" size="icon" aria-label="Редактировать продуктовую команду" onClick={() => {setTeam(direction.team); setEditingTeam(true);}}>✎</Button></div><div className="team-grid">{Object.entries(direction.team).map(([role, personId]) => { const person = db.directory.find(p => p.id === personId); return <div className="team-member" key={role}><p className="muted">{role}</p><div><span>{person?.name || '—'}{person && <a href={'mailto:'+person.email}>{person.email}</a>}</span></div></div>; })}</div></section></div><label className="direction-search"><span className="sr-only">Поиск курсов</span><input aria-label="Поиск курсов направления" placeholder="Найти курс" value={courseQuery} onChange={event => setCourseQuery(event.target.value)} /></label><CourseTable courses={visibleCourses} showLead/><Link to={version === 'v2' ? '/2' : '/'}>Все направления</Link><Dialog open={editingTeam} onOpenChange={setEditingTeam} title="Редактировать продуктовую команду" description="Выберите сотрудников из демо-справочника."><div className="team-edit-form">{Object.keys(team).map(role => <label className="field" key={role}><span>{role}</span><Select value={team[role]} onChange={value => setTeam(current => ({ ...current, [role]: value }))} options={db.directory.map(person => ({ value: person.id, label: person.name, description: person.email }))}/></label>)}<div className="dialog-actions"><Button variant="outline" onClick={() => setEditingTeam(false)}>Отмена</Button><Button onClick={() => { try { update(d => ({ ...d, directions: d.directions.map(item => item.id === direction.id ? { ...item, team } : item) })); setEditingTeam(false); } catch {feedback('Не удалось сохранить команду',true);} }}>Сохранить</Button></div></div></Dialog></div>;
}

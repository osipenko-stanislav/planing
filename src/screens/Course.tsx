import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useRepository } from '../data/repository';
import { hireStatuses, roles, isEmployee, assignedPerson, currentPositions, positionTypes } from '../domain/model';
import { Badge, CourseStatus, HireStatus, RoleIndicator, Levels, StaffingCard } from '../components/Planning';
import { Avatar, Icon } from '../components/Icon';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { useFeedback } from '../components/Feedback';
import { FilterSelect } from '../components/ui/filter-select';
import { NotFound } from './NotFound';
import { usePrototypeVersion } from '../lib/version';
export function Course() {
  const { id } = useParams(); const { db, update } = useRepository(); const [params, setParams] = useSearchParams();
  const feedback = useFeedback();
  const enhanced = usePrototypeVersion() === 'v2';
  const [expanded, setExpanded] = useState<string[]>([...roles]);
  const course = db.courses.find(c => c.id === id);
  if (!course) return <NotFound/>;
  const assignments = currentPositions(db, course.id);
  const statuses = params.getAll('status');
  const visible = (status?: string) => !statuses.length || statuses.includes(status || 'Создан');
  return <><div className="page-heading course-heading"><div><h1>{course.name}</h1>{enhanced && <p className="muted course-lms-id">LMS ID: {course.lmsId || course.id}</p>}</div><CourseStatus course={course}/><Button asChild className="heading-action" variant="ghost" size="icon"><Link aria-label="Редактировать курс" to={`/courses/${course.id}/edit`}><Icon name="edit"/></Link></Button></div>
    <div className="dashboard-row course-dashboard"><StaffingCard courseIds={[course.id]}/></div>
    <div className="tabs" role="tablist" aria-label="Разделы курса">{[['team', 'Команда'], ['info', 'Общая информация']].map(([key, label]) => <button key={key} role="tab" aria-selected={(params.get('tab') || 'team') === key} onClick={() => { const next = new URLSearchParams(params); next.set('tab', key); setParams(next); }}>{label}</button>)}</div>
    {params.get('tab') === 'info' ? <dl className="details"><dt>Поднаправление</dt><dd>{course.directionIds.map(id => <span key={id}>{db.directions.find(d=>d.id===id)?.name}</span>)}</dd><dt>Семестр</dt><dd>{course.year} {course.semester}</dd><dt>Уровень образования</dt><dd><Levels values={course.levels}/></dd><dt>Набор студентов</dt><dd>{course.intake}</dd><dt>Тип запуска</dt><dd>{course.launch}</dd></dl> : <><div className="toolbar team-toolbar"><FilterSelect label="Статус найма" values={params.getAll('status')} onChange={values => { const next = new URLSearchParams(params); next.delete('status'); values.forEach(value => next.append('status', value)); setParams(next, { replace: true }); }} options={hireStatuses}/></div>
    <div className="table-scroll"><table className={`team-table ${enhanced ? 'is-enhanced' : ''}`}><colgroup><col className="team-position"/>{enhanced && <><col className="team-metric"/><col className="team-metric"/></>}<col className="team-metric"/><col className="team-metric"/><col className="team-metric"/><col className="team-actions"/></colgroup><thead><tr><th>Позиция</th>{enhanced && <><th>Тип оформления</th><th>Вид договора</th></>}<th>План</th><th>Факт</th><th>Вакансии</th><th/></tr></thead>
    {roles.map(role => {
      const rows = assignments.filter(a => a.role === role).map(a => ({ assignment: a, person: assignedPerson(db, a) }));
      const employees = rows.filter(row => row.person && isEmployee(row.person.status)).length;
      const vacant = rows.filter(row => !row.person).length;
      if (!rows.some(r => visible(r.person?.status))) return null;
      const open = expanded.includes(role);
      return <tbody key={role} className="role-group"><tr className="role-row"><td><button aria-expanded={open} onClick={() => setExpanded(values => open ? values.filter(value => value !== role) : [...values, role])}><RoleIndicator complete={course.plan[role] > 0 && employees >= course.plan[role]}/>{role}</button></td>{enhanced && <><td aria-hidden="true"></td><td aria-hidden="true"></td></>}<td>{course.plan[role]}</td><td>{employees || '—'}</td><td>{vacant || '—'}</td><td><button className="role-toggle" aria-label={`${open ? 'Свернуть' : 'Развернуть'} ${role}`} onClick={() => setExpanded(values => open ? values.filter(value => value !== role) : [...values, role])}><img src={import.meta.env.BASE_URL + 'assets/filter-chevron-down.svg'} className={open ? 'rotate' : ''} alt=""/></button></td></tr>
      {open && rows.map(({assignment, person}, index) => {
        if (!visible(person?.status)) return null;
        const duplicate = person && assignments.filter(a => a.personId === person.id).length > 1;
        const query = `?course=${course.id}${duplicate || !person ? '&slot=' + assignment.id : ''}`;
        const edit = person ? `/people/${person.id}/edit${query}` : `/people/new${query}&role=${encodeURIComponent(role)}`;
        return <tr className={person ? 'person-row' : 'vacancy-row'} key={assignment.id}>
          <td>{person ? <Link className="person-link" to={`/people/${person.id}${query}`}>
            <Avatar name={person.name} size={24}/><span className="person-name" title={person.name}>{person.name || 'Кандидат не указан'}</span>
            {person.contactsNew && <Badge tone="purple">Новый</Badge>}</Link>
            : <Link to={edit} className="vacancy-label"><span className="vacancy-avatar" aria-hidden="true"/>Вакансия открыта</Link>}</td>
          {enhanced && <><td><Select label={`Тип оформления · ${role} ${index + 1}`} options={positionTypes}
            value={assignment.positionType || person?.positionType || 'Новый найм'}
            onChange={value => {
              try {
                update(d => ({ ...d, assignments: d.assignments.map(a => a.id === assignment.id
                  ? { ...a, positionType: value as typeof positionTypes[number] } : a) }));
              } catch { feedback('Не удалось сохранить тип оформления', true); }
            }}/></td><td>{person?.employmentType || '—'}</td></>}
          <td colSpan={3}>{person && <HireStatus status={person.status}/>}</td>
          <td><Button asChild variant="ghost" size="icon" className="person-edit">
            <Link aria-label={person ? 'Редактировать карточку' : `Заполнить вакансию: ${role}, ${index + 1}`} to={edit}><Icon name="edit"/></Link>
          </Button></td>
        </tr>;
      })}
      </tbody>;
    })}</table></div>{assignments.length > 0 && !assignments.some(a => visible(assignedPerson(db,a)?.status)) && <p className="empty">Нет позиций с выбранным статусом</p>}{!assignments.length && <p className="empty">В плане курса пока нет позиций. <Link to={`/courses/${course.id}/edit`}>Редактировать план</Link></p>}</>}
  </>;
}

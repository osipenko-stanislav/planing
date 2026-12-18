import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Avatar, Icon } from '../components/Icon';
import { Paginated } from '../components/Pagination';
import { Button } from '../components/ui/button';
import { FilterSelect } from '../components/ui/filter-select';
import { Select } from '../components/ui/select';
import { useFeedback } from '../components/Feedback';
import { useRepository } from '../data/repository';
import { assignedPerson, occupiesVacancy, isEmployee, roles, type Person } from '../domain/model';
import { NotFound } from './NotFound';

export function Candidates() {
  const { db } = useRepository();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const selectedRoles = params.getAll('role');
  const selectedCourses = params.getAll('course');
  function change(key: string, values: string[]) {
    const next = new URLSearchParams(params);
    next.delete(key);
    next.delete('page');
    values.filter(Boolean).forEach(value => next.append(key, value));
    setParams(next, { replace: true });
  }
  const rows = db.people.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .map(person => ({ person, assignments: db.assignments.filter(a => a.personId === person.id) }))
    .filter(({ assignments }) => (!selectedRoles.length && !selectedCourses.length) || assignments.some(a =>
      (!selectedRoles.length || selectedRoles.includes(a.role)) && (!selectedCourses.length || selectedCourses.includes(a.courseId))))
    .sort((a,b) => a.person.name.localeCompare(b.person.name,'ru'));
  const courseOptions = db.courses.map(c => ({value:c.id,label:`${c.name} · ${c.year}, ${c.semester}`}));
  return <>
    <div className="page-heading"><h1>База кандидатов</h1></div>
    <div className="toolbar candidate-toolbar">
      <input className="search-input" aria-label="Поиск по ФИО" placeholder="Поиск по ФИО" value={query} onChange={e => change('q',[e.target.value])}/>
      <FilterSelect label="Роль" values={selectedRoles} options={roles} onChange={values => change('role', values)}/>
      <FilterSelect label="Курс" values={selectedCourses} options={courseOptions} onChange={values => change('course', values)}/>
      {Boolean(query || selectedRoles.length || selectedCourses.length) && <Button variant="ghost" onClick={() => setParams({}, {replace:true})}>Сбросить фильтры</Button>}
    </div>
    {!rows.length ? <p className="empty">Кандидаты не найдены. Измени запрос или сбрось фильтры.</p> :
      <Paginated items={rows} label="Кандидаты" name="page">{items =>
        <div className="table-scroll"><table className="candidate-table"><thead><tr><th>ФИО</th><th>Почта</th><th>Роль</th><th>Курс</th></tr></thead>
          <tbody>{items.map(({person, assignments}) => {
            const path = '/2/candidates/' + person.id + (params.size ? '?' + params : '');
            const courses = [...new Set(assignments.map(a => a.courseId))];
            return <tr key={person.id} className="course-row" onClick={e => {
              if (!(e.target as HTMLElement).closest('a')) navigate(path);
            }}>
              <td><Link className="person-link" to={path}><Avatar name={person.name} size={32}/>{person.name || 'Кандидат не указан'}</Link></td>
              <td>{person.email || '—'}</td>
              <td>{[...new Set(assignments.map(a => a.role))].join(', ') || '—'}</td>
              <td>{courses.length ? courses.map(id => <div key={id}>{db.courses.find(c => c.id === id)?.name}</div>) : '—'}</td>
            </tr>;
          })}</tbody></table></div>
      }</Paginated>}
  </>;
}

export function CandidateProfile() {
  const { db } = useRepository();
  const { id } = useParams();
  const person = db.people.find(p => p.id === id);
  const [params,setParams] = useSearchParams();
  if (!person) return <NotFound/>;
  const courses = params.get('tab') === 'courses';
  const assignments = db.assignments.filter(a => a.personId === id);
  return <>
    <div className="person-heading"><Avatar name={person.name} size={80}/><h1>{person.name || 'Кандидат не указан'}</h1></div>
    <div className="tabs" role="tablist" aria-label="Профиль кандидата">
      {['Основная информация','Курсы'].map((label,i) => <button key={label} role="tab" aria-selected={courses === Boolean(i)}
        onClick={() => { const next = new URLSearchParams(params); if (i) next.set('tab','courses'); else next.delete('tab'); setParams(next,{replace:true}); }}>{label}</button>)}
    </div>
    {!courses ? <ProfileFields key={person.id} person={person}/> : !assignments.length ? <p className="empty">Назначений пока нет</p> :
      <div className="table-scroll"><table className="candidate-table candidate-courses">
        <thead><tr><th>Курс</th><th>Год и семестр</th><th>Роль</th><th>Пар в неделю</th><th>Условия оплаты</th><th>Комментарий</th></tr></thead>
        <tbody>{assignments.map(a => {
          const course = db.courses.find(c => c.id === a.courseId)!;
          const details = assignedPerson(db,a)!;
          return <tr key={a.id}><td><Link to={`/courses/${course.id}`}>{course.name}</Link></td><td>{course.year}, {course.semester}</td>
            <td>{a.role}{!occupiesVacancy(details.status) && <div className="muted">{details.status}</div>}</td><td>{details.pairs || '—'}</td><td>{a.pay || '—'}</td><td>{details.comment || '—'}</td></tr>;
        })}</tbody>
      </table></div>}
  </>;
}

function ProfileFields({person}: {person: Person}) {
  const {update} = useRepository();
  const feedback = useFeedback();
  const initial = person.profile || { active:isEmployee(person.status), title:'', contract:person.employmentType === 'ТД' ? 'ТК' : person.employmentType, from:'', to:'', negotiator:'' };
  const [profile,setProfile] = useState(initial);
  const [editing,setEditing] = useState(false);
  const date = (value:string) => value ? value.split('-').reverse().join('.') : '—';
  if (!editing) return <>
    <dl className="details">
      <dt>ФИО</dt><dd>{person.name || '—'}</dd>
      <dt>Личная почта</dt><dd>{person.email ? <a href={'mailto:'+person.email}>{person.email}</a> : '—'}</dd>
      <dt>Telegram</dt><dd>{person.telegram || '—'}</dd>
      <dt>Кто обсуждает условия</dt><dd>{profile.negotiator || '—'}</dd>
      <dt>Действующий исполнитель</dt><dd>{profile.active ? 'Да' : 'Нет'}</dd>
      {profile.active && <><dt>Текущая должность</dt><dd>{profile.title || '—'}</dd><dt>Вид договора</dt><dd>{profile.contract || '—'}</dd>
        <dt>Дата начала договора</dt><dd>{date(profile.from)}</dd><dt>Дата окончания договора</dt><dd>{date(profile.to)}</dd></>}
    </dl>
    <Button variant="outline" onClick={() => setEditing(true)}><Icon name="edit"/>Редактировать данные</Button>
  </>;
  return <form className="person-form" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name')).trim();
    if (!name) return feedback('Укажи ФИО',true);
    try {
      update(d => ({...d,people:d.people.map(p => p.id === person.id ?
        {...p,profile,name,email:String(data.get('email')),telegram:String(data.get('telegram'))} : p)}));
      setEditing(false); feedback('Изменения сохранены');
    } catch {feedback('Не удалось сохранить профиль',true);}
  }}>
    <fieldset>
      <label className="field">ФИО<input name="name" defaultValue={person.name} required/></label>
      <label className="field">Личная почта<input name="email" type="email" defaultValue={person.email}/></label>
      <label className="field">Telegram<input name="telegram" pattern="@[a-zA-Z0-9_]+" defaultValue={person.telegram}/></label>
      <label className="field">Кто обсуждает условия<input value={profile.negotiator} onChange={e => setProfile({...profile,negotiator:e.target.value})}/></label>
      <div className="field">Действующий исполнитель<Select label="Действующий исполнитель" options={['Да','Нет']} value={profile.active?'Да':'Нет'} onChange={v => setProfile({...profile,active:v==='Да'})}/></div>
      {profile.active && <>
        <label className="field">Текущая должность<input value={profile.title} onChange={e => setProfile({...profile,title:e.target.value})}/></label>
        <div className="field">Вид договора<Select label="Вид договора" value={profile.contract} options={['ТК','ГПД']} onChange={contract => setProfile({...profile,contract})}/></div>
        <div className="form-two-columns">
          <label className="field">Дата начала договора<input type="date" value={profile.from} onChange={e => setProfile({...profile,from:e.target.value})}/></label>
          <label className="field">Дата окончания договора<input type="date" min={profile.from} value={profile.to} onChange={e => setProfile({...profile,to:e.target.value})}/></label>
        </div>
      </>}
    </fieldset>
    <div className="form-actions"><Button type="button" variant="outline" onClick={() => {setProfile(initial); setEditing(false);}}>Отмена</Button><Button>Сохранить</Button></div>
  </form>;
}

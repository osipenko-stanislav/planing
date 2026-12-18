import { Paginated } from './Pagination'; import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useRepository } from '../data/repository';
import { usePrototypeVersion } from "../lib/version";
import { staffingRows, staffing, roles, positionTypes, type Course, isEmployee, occupiesVacancy } from '../domain/model';
import { Icon } from './Icon';
import { Button } from './ui/button';
import type { Option } from './ui/select';
import { FilterSelect } from './ui/filter-select';
import { Dialog } from './ui/dialog';
export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: string }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
export function HireStatus({ status }: { status: string }) { return <span className={`hire-status ${isEmployee(status) ? 'hire-employee' : ['Оформление удалено','Оформление отменено','Предотмена оформления'].includes(status) ? 'hire-cancelled' : 'hire-candidate'}`}><i aria-hidden="true"/>{status}</span>; }
export function RoleIndicator({ complete }: { complete: boolean }) { return <span className="role-indicator" aria-label={complete ? 'Комплект' : 'Есть открытые вакансии'}><Icon name={complete ? 'check' : 'clock'}/></span>; }
export function CourseStatus({ course }: { course: Course }) { const { db } = useRepository(); const s = staffing(db, [course.id]); return s.employees >= s.plan && s.plan > 0 ? <Badge tone="green">● Комплект</Badge> : s.employees + s.candidates > 0 ? <span className="recruitment-badge"><i/>Идет набор</span> : <span className="muted">—</span>; }
export function Levels({ values }: { values: string[] }) { return <span className="levels">{values.map(v => <Badge key={v} tone={v === 'БАК' ? 'lime' : v === 'МАГ' ? 'lavender' : 'purple'}>{v}</Badge>)}</span>; }
export function StaffingCard({ courseIds, filters = {} }: { courseIds: string[]; filters?: { positionTypes?: string[]; employmentTypes?: string[]; roles?: string[] } }) {
  const { db } = useRepository(); const s = staffing(db, courseIds, filters); const [detailsOpen, setDetailsOpen] = useState(false); const [detailKind, setDetailKind] = useState<'all' | 'employees' | 'candidates' | 'open'>('all');
  const employeeAngle = s.plan ? Math.min(180, s.employees / s.plan * 180) : 0;
  const candidateAngle = s.plan ? Math.min(180, (s.employees + s.candidates) / s.plan * 180) : 0;
  const enhanced = usePrototypeVersion() === 'v2';
  const detailRows = staffingRows(db, courseIds, filters).filter(({person}) =>
    detailKind === 'all' || (!person ? detailKind === 'open' : detailKind === (isEmployee(person.status) ? 'employees' : 'candidates')));
  function show(kind: typeof detailKind) { setDetailKind(kind); setDetailsOpen(true); }
  const legend = [
    ['employees', 'Сотрудников', 'green', s.employees],
    ['candidates', 'Кандидатов', 'amber', s.candidates],
    ['open', 'Вакансий открыто', '', s.open]
  ] as const;
  const title = <><Icon name="user"/>Вакансий закрыто</>;
  return <><section className="summary-card staffing-card" aria-label="Кадровые показатели">
    {enhanced ? <button type="button" className="card-title card-title-button" onClick={() => show('all')}>{title}</button> : <div className="card-title">{title}</div>}
    <div className="staffing-bottom">
      <div className="gauge">
        <div className="gauge-ring" style={{ background: `conic-gradient(from 270deg, #00b884 0deg ${employeeAngle}deg, #ffb800 ${employeeAngle}deg ${candidateAngle}deg, #f4f4f5 ${candidateAngle}deg 180deg, transparent 180deg)` }}/>
        <div className="gauge-caption"><strong>{s.percent}%</strong><span>из {s.plan} вакансий</span></div>
        {enhanced && <button className="gauge-overview" aria-label="Все позиции" onClick={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - rect.left - rect.width / 2;
          const y = rect.bottom - event.clientY;
          const radius = Math.hypot(x, y) / rect.height;
          if (!event.detail || !s.plan || radius < 0.7 || radius > 1) return show('all');
          const angle = Math.atan2(y, -x) * 180 / Math.PI;
          show(angle < employeeAngle ? 'employees' : angle < candidateAngle ? 'candidates' : 'open');
        }}/>}
      </div>
      <div className="gauge-legend">{legend.map(([kind,label,color,count]) => {
        const content = <><i className={`dot ${color}`}/>{label} <b>{count}</b></>;
        return enhanced ? <button key={kind} aria-label={`Сектор ${kind === 'open' ? 'вакансий' : label.toLowerCase()}`} onClick={() => show(kind)}>{content}</button> : <div key={kind}>{content}</div>;
      })}</div>
    </div>
  </section><Dialog open={detailsOpen} onOpenChange={setDetailsOpen} title="Детализация вакансий" description="Позиции и люди в выбранном наборе курсов."><div className="staffing-details"><div className="detail-kind-tabs">{[['all','Все'],['employees','Сотрудники'],['candidates','Кандидаты'],['open','Вакансии']].map(([key,label]) => <button type="button" key={key} aria-pressed={detailKind === key} onClick={() => setDetailKind(key as typeof detailKind)}>{label}</button>)}</div>{detailRows.length ? detailRows.map(row => <div className="staffing-detail-row" key={row.assignment.id}><strong>{row.assignment.role}</strong><span>{row.person ? row.person.name || 'Кандидат не указан' : 'Вакансия открыта'}</span><span className="muted">{row.person && row.person.status + ' · '}{row.course?.name}</span></div>) : <p className="empty">Нет позиций в этой категории.</p>}</div></Dialog></>;
}
export function useCourseFilters(defaults = false) {
  const [params, setParams] = useSearchParams(); const { db } = useRepository();
  const defaultsApplied = useRef(false);
  useEffect(() => {
    if (!defaults || defaultsApplied.current) return;
    defaultsApplied.current = true;
    if (params.has('periodReset') || params.get('year') || params.get('semester')) return;
    const next = new URLSearchParams(params); next.set('year', '2027'); next.set('semester', 'Весна');
    setParams(next, { replace: true });
  }, [defaults, params, setParams]);
  const set = (name: string, value: string | string[]) => { const next = new URLSearchParams(params); next.delete(name); if (name === 'year' || name === 'semester') next.set('periodReset','1'); for (const item of Array.isArray(value) ? value : [value]) if (item && item !== 'all') next.append(name, item); for (const key of [...next.keys()]) if (key === 'page' || key.startsWith('courses-') && !key.endsWith('Size')) next.delete(key); setParams(next, { replace: true }); };
  const courses = db.courses.filter(c => {
    const s = staffing(db, [c.id]);
    return (!params.get('q') || c.name.toLowerCase().includes(params.get('q')!.toLowerCase()))
      && (!params.get('direction') || c.directionIds.some(direction => params.getAll('direction').includes(direction)))
      && (!params.get('year') || params.getAll('year').includes(c.year))
      && (!params.get('semester') || params.getAll('semester').includes(c.semester))
      && (!params.get('level') || c.levels.some(level => params.getAll('level').includes(level)))
      && (!params.get('course') || params.getAll('course').includes(c.id))
      && (!params.get('recruitment') || params.getAll('recruitment').some(status => status === 'complete' ? s.plan > 0 && s.employees >= s.plan : s.employees < s.plan))
;
  });
  return { params, set, courses };
}
export function Filters({ filters, onAdd }: { filters: ReturnType<typeof useCourseFilters>; onAdd?: () => void }) {
  const { db } = useRepository(); const [searchOpen, setSearchOpen] = useState(Boolean(filters.params.get('q')));
  const configs: [string, string, (string | Option)[]][] = [
    ['direction', 'Направление', db.directions.map(d => ({value:d.id,label:d.name}))], ['course','Курс',db.courses.map(c=>({value:c.id,label:c.name}))], ['positionType','Тип оформления',[...positionTypes]], ['employmentType','Вид договора',['ТД', 'ГПД']], ['role','Роль',[...roles]], ['year', 'Год', [...new Set(db.courses.map(c => c.year))].sort().reverse()],
    ['semester', 'Семестр', ['Осень', 'Весна']],
    ['level', 'Уровень', ['БАК', 'МАГ', 'ДПО']],
    ['recruitment', 'Статус набора', [{ value: 'hiring', label: 'Идет набор' }, { value: 'complete', label: 'Комплект' }]],
    
  ];
  return <div className="toolbar"><div className="filters">{[...configs].sort((a,b)=>['direction','year','semester','level','recruitment','course','role','positionType','employmentType'].indexOf(a[0])-['direction','year','semester','level','recruitment','course','role','positionType','employmentType'].indexOf(b[0])).map(([key, title, options]) => <FilterSelect key={key} label={title} values={filters.params.getAll(key)} onChange={v => filters.set(key, v)} options={options}/>)}</div><div className="toolbar-actions">{searchOpen && <input autoFocus className="search-input" aria-label="Поиск курсов" placeholder="Найти курс" value={filters.params.get('q') || ''} onChange={e => filters.set('q', e.target.value)}/>}<Button variant="ghost" size="icon" aria-label="Поиск" onClick={() => { if (searchOpen) filters.set('q',''); setSearchOpen(!searchOpen); }}><Icon name="search"/></Button>{onAdd && <Button onClick={onAdd}><Icon name="plus"/>Курс</Button>}</div></div>;
}
export function CourseTable({ courses, showLead = false }: { courses: Course[]; showLead?: boolean }) {
  const { db } = useRepository(); const navigate = useNavigate(); const [reverse, setReverse] = useState(false); const [sortYear,setSortYear] = useState(false);
  const sorted = [...courses].sort((a, b) => ((sortYear ? a.year.localeCompare(b.year) : 0) || a.name.localeCompare(b.name, 'ru')) * (reverse ? -1 : 1));
  return <Paginated items={sorted} name="page" label="Курсы направления">{rows => <div className={showLead ? 'table-scroll direction-courses' : 'table-scroll'}><table><thead><tr><th><button className="table-sort" onClick={() => {setSortYear(false); setReverse(!sortYear && !reverse);}}>Курс <img src={import.meta.env.BASE_URL + 'assets/6862-3046-imgChevronSelectorVertical.svg'} alt='' /></button></th>{showLead && <><th>Лид курса</th></>}<th><button className="table-sort" onClick={() => {setSortYear(true); setReverse(sortYear && !reverse);}}>Год <img className='header-sort-icon' src={import.meta.env.BASE_URL + 'assets/6862-3046-imgChevronSelectorVertical.svg'} alt='' /></button></th><th>Семестр</th><th>Уровень</th><th>Статус набора</th>{showLead && <><th>План</th><th>Факт</th><th>Открыто</th></>}</tr></thead><tbody>{rows.map(c => { const s = staffing(db, [c.id]); const lead = staffingRows(db, [c.id], { roles: ['Лид курса'] })[0]?.person; const openCourse = (event: React.MouseEvent<HTMLTableRowElement>) => { if ((event.target as HTMLElement).closest('a,button')) return; navigate(`/courses/${c.id}`); }; return <tr key={c.id} className="course-row" tabIndex={0} onClick={openCourse} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); navigate(`/courses/${c.id}`); } }}><td className="course-name"><Link to={`/courses/${c.id}`}>{c.name}</Link></td>{showLead && <><td>{lead ? <Link to={`/people/${lead.id}?course=${c.id}`}>{lead.name}{isEmployee(lead.status) && <span className="positive" aria-label="Лид оформлен"> ✓</span>}</Link> : '—'}</td></>}<td>{c.year}</td><td>{c.semester}</td><td><Levels values={c.levels}/></td><td><CourseStatus course={c}/></td>{showLead && <><td>{s.plan}</td><td>{s.employees}</td><td>{s.open}</td></>}</tr>; })}{!courses.length && <tr><td colSpan={showLead ? 9 : 5} className="empty">Курсы не найдены. Измени условия поиска.</td></tr>}</tbody></table></div>}</Paginated>;
}

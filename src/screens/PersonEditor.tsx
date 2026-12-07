import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useBeforeUnload, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useRepository } from '../data/repository';
import { emptyPerson, personSchema, positionTypes, basePositionTypes, hireStatuses, isEmployee, roles, questionnaireOptions, scheduleOptions, historyOptions, type PersonFields, type Person } from '../domain/model';
import { Button } from '../components/ui/button';
import { Dialog } from '../components/ui/dialog';
import { Select } from '../components/ui/select';
import { DatePicker } from '../components/ui/date-picker';
import { useFeedback } from '../components/Feedback';
import { candyCandidate, jiraTask } from '../data/demo';
import { usePrototypeVersion } from '../lib/version';
import { NotFound } from './NotFound';
export function PersonEditor() {
  const { id } = useParams(); const { db } = useRepository(); const [params] = useSearchParams();
  const person = db.people.find(p => p.id === id); const creating = id === undefined;
  if (!creating && !person) return <NotFound/>;
  const courseId = params.get('course') || '';
  if (creating && !db.courses.some(c => c.id === courseId)) return <NotFound/>;
  return <EditorForm key={person?.id || 'new'} person={person} courseId={courseId} role={params.get('role') || roles[0]}/>;
}
function EditorForm({ person, courseId, role }: { person?: Person; courseId: string; role: string }) {
  const { db, update } = useRepository(); const version = usePrototypeVersion(); const feedback = useFeedback(); const navigate = useNavigate(); const [cancel, setCancel] = useState(false); const [saving, setSaving] = useState(false); const [saveError, setSaveError] = useState('');
  const bypass = useRef(false);
  const { register, control, watch, handleSubmit, formState: { errors, isDirty }, reset, setValue, setError, clearErrors } = useForm<PersonFields>({ resolver: zodResolver(personSchema), defaultValues: { ...emptyPerson, ...person }, mode: 'onSubmit', reValidateMode: 'onChange' });
  const candyUrl = watch('candyUrl'); const enhanced = version === 'v2'; const positionType = watch('positionType'); const syncedCandy = useRef(person?.candyUrl || ''); const syncedJira = useRef(person?.jiraUrl || ''); const status = watch('status'); const employee = isEmployee(status); const manualStatus = enhanced && (positionType === 'Переоформление (ДС)' || positionType === 'Новый найм (иностранный гражданин)');
  const target = person ? `/people/${person.id}${courseId ? `?course=${courseId}` : ''}` : `/courses/${courseId}`;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !bypass.current && isDirty && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => { if (isDirty && !bypass.current) { event.preventDefault(); event.returnValue = ''; } }, [isDirty]));
  useEffect(() => { bypass.current = false; }, []);
  async function save(values: PersonFields) {
    setSaving(true); setSaveError('');
    try {
      if(values.candyUrl && !candyCandidate(values.candyUrl) && values.candyUrl !== person?.candyUrl){setError('candyUrl',{message:'Карточка кандидата не найдена'});setSaving(false);return;} if(values.jiraUrl && !jiraTask(values.jiraUrl) && values.jiraUrl !== person?.jiraUrl){setError('jiraUrl',{message:'Задача не найдена'});setSaving(false);return;} const selected = db.directory.find(p => p.id === values.employeeId);
      const data = { ...values, startDate: values.startDate && /^\d{2}\.\d{2}\.\d{4}$/.test(values.startDate) ? values.startDate.split('.').reverse().join('-') : values.startDate, name: employee && selected ? selected.name : values.name };
      const contactsChanged = (['telegram', 'email', 'universityEmail'] as const).some(k => Boolean(data[k]) && data[k] !== (person?.[k] || ''));
      const linkedAssignments = person ? db.assignments.filter(assignment => assignment.personId === person.id) : [];
      const cloneForCourse = Boolean(person && courseId && linkedAssignments.length > 1);
      const personId = cloneForCourse || !person ? crypto.randomUUID() : person.id;
      update(d => {
        const nextPeople = person
          ? cloneForCourse ? [...d.people, { ...data, id: personId, contactsNew: contactsChanged }] : d.people.map(item => item.id === person.id ? { ...item, ...data, contactsNew: item.contactsNew || contactsChanged } : item)
          : [...d.people, { ...data, id: personId, contactsNew: contactsChanged }];
        const nextAssignments = person
          ? d.assignments.map(assignment => {
            if (assignment.personId !== person.id || (courseId && assignment.courseId !== courseId)) return assignment;
            if (!courseId && linkedAssignments.length > 1 && data.positionType === person.positionType) return assignment;
            return { ...assignment, personId, positionType: data.positionType as typeof positionTypes[number] };
          })
          : [...d.assignments, { id: crypto.randomUUID(), personId, courseId, role: roles.includes(role as typeof roles[number]) ? role as typeof roles[number] : roles[0] }];
        return { ...d, people: nextPeople, assignments: nextAssignments };
      });
      bypass.current = true; reset(data); feedback(person ? 'Изменения сохранены' : 'Карточка добавлена'); navigate(`/people/${personId}${courseId ? `?course=${courseId}` : ''}`, { replace: !person });
    } catch { setSaveError('Не смогли сохранить изменения. Проверь доступ к хранилищу браузера и попробуй снова.'); } finally { setSaving(false); }
  }
  function syncDemo() {
    const candy=watch('candyUrl'), jira=watch('jiraUrl'); const candidate=candyCandidate(candy), task=jiraTask(jira);
    if(candy && !candidate) setError('candyUrl',{message:'Карточка кандидата не найдена'}); else clearErrors('candyUrl');
    if(candidate && syncedCandy.current!==candy) {setValue('name',candidate.name,{shouldDirty:true});setValue('email',candidate.email,{shouldDirty:true});setValue('telegram',candidate.telegram,{shouldDirty:true});syncedCandy.current=candy;}
    if(jira && !task) setError('jiraUrl',{message:'Задача не найдена'}); else clearErrors('jiraUrl');
    const done=watch('positionType')==='Оформлен' || task?.status==='Оформлен';
    if(task && syncedJira.current!==jira){setValue('status',done?'Оформлен':task.status,{shouldDirty:true});setValue('employmentType',task.employmentType,{shouldDirty:true});setValue('employmentCondition',task.employmentCondition || '',{shouldDirty:true});setValue('startDate',task.startDate,{shouldDirty:true});syncedJira.current=jira;}
    if(done && candidate){setValue('employeeId',candidate.masterId,{shouldDirty:true});setValue('masterId',candidate.masterId,{shouldDirty:true});}
  }
  const select = (key: keyof PersonFields, options: readonly string[] | { value: string; label: string; description?: string }[], onChangeExtra?: (v: string) => void) => <Controller name={key} control={control} render={({ field }) => <Select id={key} value={String(field.value)} onChange={v => { field.onChange(v); onChangeExtra?.(v); }} options={options} invalid={!!errors[key]} disabled={saving || key === 'employeeId' && !!candyCandidate(candyUrl)}/>}/>;
  const field = (key: keyof PersonFields, label: string, child: ReactNode) => <div className="field" key={key}><label htmlFor={key}>{label}</label>{child}{errors[key] && <small id={`${key}-error`} className="field-error" role="alert">{errors[key]?.message}</small>}</div>;
  const input = (key: keyof PersonFields, label: string, type = 'text', placeholder?: string) => field(key, label, <input id={key} type={type} placeholder={placeholder} {...register(key)} readOnly={key === 'name' && !!candyCandidate(candyUrl)} disabled={saving} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-error` : undefined}/>);
  const textarea = (key: 'notes' | 'comment' | 'employmentCondition', label: string) => field(key, label, <textarea id={key} {...register(key)} disabled={saving}/>);
  return <><h1>{person ? 'Редактировать данные' : 'Добавить кандидата / сотрудника'}</h1><form className='person-form' onBlur={e=>{if(['candyUrl','jiraUrl'].includes(e.target.id))syncDemo();}} noValidate onSubmit={handleSubmit(save, () => setSaveError('Проверь выделенные поля. Введённые данные сохранены в форме.'))}><fieldset disabled={saving}><legend>Общая информация</legend><p className='demo-help'>Демо: Candy — https://candy.example/candidates/1 (также 2, 3). Jira — https://jira.example/browse/DEMO-1 (оффер), DEMO-2 (подписание), DEMO-3 (оформлен).</p>{field('positionType','Тип оформления',select('positionType',(enhanced ? positionTypes : basePositionTypes),v=>{setValue('status',v==='Оформлен'?'Оформлен':manualStatus?'Создан':jiraTask(watch('jiraUrl'))?.status || 'Создан',{shouldDirty:true}); }))}{field('status','Статус найма',manualStatus ? select('status', hireStatuses) : <><input id='status' readOnly value={status}/><small className='field-secondary'>Заполняется автоматически из Jira</small></>)}{(showEmploymentType(status) || manualStatus) && field('employmentType','Вид договора', manualStatus ? select('employmentType', ['ТД', 'ГПД']) : <><input id='employmentType' readOnly value={watch('employmentType') || '—'}/><small className='field-secondary'>Заполняется автоматически из Jira</small></>)}{positionType !== 'Оформлен' && input('name', 'Кандидат', 'text', 'Введи имя кандидата')}{positionType !== 'Оформлен' && input('candyUrl', ['Переоформление (ДС)', 'Новый найм (иностранный гражданин)'].includes(positionType) ? 'Карточка кандидата в Candy' : 'Карточка кандидата в Candy *', 'url', 'https://candy.example/candidates/1')}{positionType !== 'Оформлен' && (manualStatus ? input('tworkUrl', 'Запрос в T-work *', 'url', 'https://t-work.example/...') : input('jiraUrl', `Jira-таска по ${employee ? 'сотруднику' : 'кандидату'}`, 'url', 'https://'))}{enhanced && textarea('employmentCondition', 'Условия оформления')}{positionType === 'Оформлен' && field('employeeId', 'Сотрудник', select('employeeId', db.directory.map(p => ({ value: p.id, label: p.name, description: `${p.email} · ${p.employmentType || 'ТД'}` })), v => { const p = db.directory.find(p => p.id === v); if (p) { setValue('name', p.name, { shouldDirty: true, shouldValidate: true }); setValue('employmentType', p.employmentType || 'ТД', { shouldDirty: true }); } }))}{input('passUrl', 'Заявка на пропуск', 'url', 'https://')}{field('coordinatorId', 'Ответственный координатор', select('coordinatorId', [{ value: 'none', label: 'Не назначен' }, ...db.directory.map(p => ({ value: p.id, label: p.name, description: p.email }))]))}<div className="form-two-columns">{(['online', 'offline'] as const).map((key, i) => <div className="field" key={key}><label htmlFor={key}>Онбординг {i === 0 ? 'онлайн' : 'офлайн'}</label><label className="checkbox-block"><input id={key} type="checkbox" {...register(key)}/>Приглашение отправлено</label></div>)}</div>{field('questionnaire', 'Анкета ППС', select('questionnaire', questionnaireOptions))}{textarea('notes', 'Заметки')}{field('startDate', 'Дата выхода', <Controller name="startDate" control={control} render={({ field }) => <DatePicker value={String(field.value || '')} onChange={field.onChange} invalid={!!errors.startDate} disabled={saving}/>}/>) }</fieldset><fieldset disabled={saving}><legend>Сотрудничество</legend>{input('pairs', 'Количество пар в неделю', 'number', 'Введи количество')}{field('schedule', 'Пожелания по расписанию', select('schedule', scheduleOptions))}{field('history', 'История сотрудничества', select('history', historyOptions))}{textarea('comment', 'Комментарий по сотрудничеству')}</fieldset><fieldset disabled={saving}><legend>Контакты</legend>{input('telegram', 'Telegram', 'text', '@username')}{input('email', 'Личная почта', 'email', 'name@example.com')}</fieldset>{saveError && <div role="alert" className="form-error">{saveError}</div>}<div className="form-actions"><span className="muted" role="status">{saving ? 'Сохранение…' : isDirty ? 'Есть несохранённые изменения' : ''}</span><Button type="button" variant="outline" onClick={() => isDirty ? setCancel(true) : navigate(target)} disabled={saving}>Отмена</Button><Button type="submit" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</Button></div></form><Dialog open={cancel || blocker.state === 'blocked'} onOpenChange={open => { if (!open) { setCancel(false); if (blocker.state === 'blocked') blocker.reset(); } }} title="Оставить изменения несохранёнными?" description="Изменения в карточке будут потеряны. Можно вернуться к редактированию."><div className="dialog-actions"><Button variant="outline" onClick={() => { setCancel(false); if (blocker.state === 'blocked') blocker.reset(); }}>Продолжить редактирование</Button><Button onClick={() => { bypass.current = true; if (blocker.state === 'blocked') blocker.proceed(); else { reset(); setCancel(false); navigate(target); } }}>Выйти без сохранения</Button></div></Dialog></>;
}

function showEmploymentType(status:string){return ['Оффер принят','Обучение','Медосмотр','Ожидание прохождения медосмотра','В работе у команды Т','Предотмена оформления','Получение документов','Документы переданы','Трудоустройство','Уточнение','Подписание','Оформлен'].includes(status); }

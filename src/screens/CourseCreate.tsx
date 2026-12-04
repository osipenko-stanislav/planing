import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../data/repository';
import { emptyPerson, positionTypes, roles, type Course } from '../domain/model';
import { Select } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { usePrototypeVersion } from '../lib/version';

const planSchema = z.object(Object.fromEntries(roles.map(role => [role, z.number().int().min(0).max(role === 'Лид курса' ? 1 : 20)])) as Record<typeof roles[number], z.ZodNumber>);
const schema = z.object({ name: z.string().trim().min(1, 'Выбери курс'), semester: z.string().min(1, 'Выбери семестр'), year: z.string().regex(/^\d{4}$/, 'Укажи год из четырёх цифр'), level: z.string().min(1, 'Выбери уровень'), directionId: z.string().min(1, 'Выбери поднаправление'), intake: z.string().min(1, 'Укажи набор студентов'), launch: z.string().min(1, 'Выбери тип запуска'), groups: z.number().min(0), lectures: z.number().min(0), seminars: z.number().min(0), plan: planSchema });
type Fields = z.infer<typeof schema>;
type RoleTypeMap = Record<typeof roles[number], typeof positionTypes[number]>;

export function CourseCreate() {
  const { db, update } = useRepository();
  const enhanced = usePrototypeVersion() === 'v2';
  const navigate = useNavigate();
  const [roleTypes, setRoleTypes] = useState<RoleTypeMap>(Object.fromEntries(roles.map(role => [role, 'Оформлен'])) as RoleTypeMap);
  const form = useForm<Fields>({ resolver: zodResolver(schema), defaultValues: { name: '', semester: '', year: '', level: '', directionId: '', intake: '', launch: '', groups: 0, lectures: 0, seminars: 0, plan: Object.fromEntries(roles.map(role => [role, 0])) as Fields['plan'] } });
  const select = (key: keyof Fields, options: readonly (string | { value: string; label: string })[], placeholder = 'Выбери из списка', onChangeExtra?: (value: string) => void) => <Controller name={key} control={form.control} render={({ field }) => <Select value={String(field.value || '')} onChange={value => { field.onChange(value); onChangeExtra?.(value); }} options={options} placeholder={placeholder} invalid={!!form.formState.errors[key]} />} />;
  const field = (key: keyof Fields, label: string, child: React.ReactNode) => <label className="field"><span>{label}</span>{child}{form.formState.errors[key] && <small className="field-error">{form.formState.errors[key]?.message as string}</small>}</label>;
  function create(values: Fields) {
    const course: Course = { id: crypto.randomUUID(), name: values.name, directionIds: [values.directionId], year: values.year, semester: values.semester, levels: [values.level], intake: values.intake, launch: values.launch, groups: values.groups, lectures: values.lectures, seminars: values.seminars, plan: values.plan };
    update(database => {
      const people = [...database.people];
      const assignments = [...database.assignments];
      if (enhanced) for (const role of roles) for (let index = 0; index < values.plan[role]; index += 1) {
        const personId = crypto.randomUUID();
        people.push({ ...emptyPerson, id: personId, name: '', employeeId: '', status: 'Создан', positionType: roleTypes[role], candyUrl: '', jiraUrl: '', tworkUrl: '', employmentCondition: '', contactsNew: false });
        assignments.push({ id: crypto.randomUUID(), personId, courseId: course.id, role, positionType: roleTypes[role] });
      }
      return { ...database, courses: [...database.courses, course], people, assignments };
    });
    navigate(`/courses/${course.id}`);
  }
  return <><h1>Добавить курс</h1><form className="course-form" noValidate onSubmit={form.handleSubmit(create)}><section className="course-form-section"><h2>Общая информация</h2><div className="form-two-columns semester-row">{field('year', 'Год', select('year', ['2024', '2025', '2026', '2027', '2028'], 'Выбери год'))}<label className="field field-no-label"><span className="sr-only">Семестр</span>{select('semester', ['Осень', 'Весна'], 'Выбери семестр')}</label></div>{field('level', 'Уровень образования', select('level', ['БАК', 'МАГ', 'ДПО']))}{field('directionId', 'Поднаправление', select('directionId', db.directions.map(direction => ({ value: direction.id, label: direction.name }))))}{field('name', 'Курс', select('name', db.courses.map(course => ({ value: course.name, label: enhanced ? `${course.id} · ${course.name}` : course.name })), 'Выбери курс', value => { const course = db.courses.find(item => item.name === value); if (course) { form.setValue('year', course.year); form.setValue('semester', course.semester); form.setValue('directionId', course.directionIds[0]); form.setValue('level', course.levels[0]); form.setValue('intake', course.intake); form.setValue('launch', course.launch); } }))}{field('launch', 'Тип запуска', select('launch', ['Новый', 'Повторный']))}{field('intake', 'Набор студентов', <input {...form.register('intake')} />)}</section><section className="course-form-section"><h2>Структура</h2>{field('groups', 'Количество групп', <input type="number" min="0" {...form.register('groups', { valueAsNumber: true })} />)}<div className="form-two-columns">{field('lectures', 'Лекций в неделю', <input type="number" min="0" {...form.register('lectures', { valueAsNumber: true })} />)}{field('seminars', 'Семинаров в неделю', <input type="number" min="0" {...form.register('seminars', { valueAsNumber: true })} />)}</div></section>{enhanced && <section className="course-form-section"><h2>Планирование команды</h2><div className="role-plan-fields">{roles.map(role => <label className="field" key={role}><span>{role}</span><input type="number" min="0" max={role === 'Лид курса' ? 1 : 20} {...form.register(`plan.${role}`, { valueAsNumber: true })} /><small className="field-secondary">Максимум {role === 'Лид курса' ? 1 : 20}</small><Select value={roleTypes[role]} onChange={value => setRoleTypes(current => ({ ...current, [role]: value as typeof positionTypes[number] }))} options={positionTypes.map(value => ({ value, label: value }))} /></label>)}</div></section>}<div className="form-actions"><Button type="button" variant="outline" onClick={() => navigate('/')}>Отмена</Button><Button type="submit">Добавить курс</Button></div></form></>;
}

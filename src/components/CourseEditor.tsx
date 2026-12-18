import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRepository } from '../data/repository';
import { roles, positionTypes, currentPositions, type Course, type Role } from '../domain/model';
import { useFeedback } from './Feedback';
import { Button } from './ui/button';
import { Select } from './ui/select';
import { usePrototypeVersion } from '../lib/version';
import { NotFound } from '../screens/NotFound';
const planSchema = z.object(Object.fromEntries(roles.map(role => [role, z.number().int().min(0).max(role === 'Лид курса' ? 1 : 20)])) as Record<Role, z.ZodNumber>);
const schema = z.object({ name: z.string().trim().min(1), directionId: z.string().min(1), year: z.string().regex(/^\d{4}$/), semester: z.string().min(1), level: z.string().min(1), intake: z.string(), launch: z.string(), groups: z.number().int().min(0), lectures: z.number().int().min(0), seminars: z.number().int().min(0), plan: planSchema });
type Fields = z.infer<typeof schema>;
export function CourseEditor({ course }: { course: Course }) {
  const { db, update } = useRepository(); const enhanced = usePrototypeVersion() === 'v2'; const feedback = useFeedback(); const navigate = useNavigate();
  const positions = currentPositions(db, course.id);
  const [editedTypes, setEditedTypes] = useState<Record<string, string>>({});
  function plannedPositions(role: Role, count: number) {
    const existing = positions.filter(a => a.role === role);
    const filled = existing.filter(a => a.personId).length;
    let vacancies = Math.max(0, count - filled);
    const kept = existing.filter(a => a.personId || vacancies-- > 0);
    return Array.from({ length: Math.min(20, count || 0) }, (_, index) => {
      const assignment = kept[index];
      const key = assignment?.id || `new-${role}-${index}`;
      const person = db.people.find(p => p.id === assignment?.personId);
      const value = editedTypes[key] || assignment?.positionType || person?.positionType || 'Новый найм';
      return { key, assignment, value };
    });
  }
  const form = useForm<Fields>({ resolver: zodResolver(schema), defaultValues: { name: course.name, directionId: course.directionIds[0] || '', year: course.year, semester: course.semester, level: course.levels[0] || '', intake: course.intake, launch: course.launch, groups: course.groups, lectures: course.lectures, seminars: course.seminars, plan: course.plan } });
  const watchedPlan = useWatch({ control: form.control, name: 'plan' });
  const field = (label: string, child: React.ReactNode, error?: string) => <label key={label} className="field"><span>{label}</span>{child}{error && <small className="field-error">{error}</small>}</label>;
  const select = (name: keyof Fields, options: readonly (string | { value: string; label: string })[]) => <Controller name={name} control={form.control} render={({ field }) => <Select value={String(field.value || '')} onChange={field.onChange} options={options} invalid={!!form.formState.errors[name]} />} />;
  function save(values: Fields) {
    const filledLimit = roles.find(role => positions.filter(a => a.role === role && a.personId).length > values.plan[role]);
    if (filledLimit) { feedback(`Нельзя уменьшить план роли «${filledLimit}». Сначала освободи занятые позиции.`, true); return; }
    try {
      update(database => {
        const assignments = [...database.assignments];
        for (const role of roles) {
          for (const { assignment, value } of plannedPositions(role, values.plan[role])) {
            const positionType = value as typeof positionTypes[number];
            if (!assignment) assignments.push({ id: crypto.randomUUID(), courseId: course.id, role, personId: null, positionType });
            else if (enhanced) assignments[assignments.indexOf(assignment)] = { ...assignment, positionType };
          }
        }
        return { ...database, assignments, courses: database.courses.map(item => item.id === course.id ? { ...item, ...values, directionIds: [values.directionId], levels: [values.level] } : item) };
      });
      form.reset(values); feedback('Курс сохранён'); navigate(`/courses/${course.id}`);
    } catch { feedback('Не удалось сохранить курс. Проверь доступ к хранилищу браузера.', true); }
  }
  return <><h1>Редактировать курс</h1><form className="course-form course-edit-form" noValidate onSubmit={form.handleSubmit(save, () => feedback('Проверь обязательные поля и количество позиций', true))}>{field('Название курса', <input {...form.register('name')} />)}{field('Направление', select('directionId', db.directions.map(d => ({ value: d.id, label: d.name }))))}{field('Год', <input {...form.register('year')} />)}{field('Семестр', select('semester', ['Осень', 'Весна']))}{field('Уровень образования', select('level', ['БАК', 'МАГ', 'ДПО']))}{field('Набор студентов', <input {...form.register('intake')} />)}{field('Тип запуска', select('launch', ['Новый', 'Повторный']))}<h2>Структура</h2>{(['groups', 'lectures', 'seminars'] as const).map((key, index) => field(['Количество групп', 'Лекций в неделю', 'Семинаров в неделю'][index], <input type="number" min="0" {...form.register(key, { valueAsNumber: true })} />))}<h2>Планирование команды</h2><div className="role-plan-fields">{roles.map(role => <div className="field" key={role}><label htmlFor={`plan-${role}`}>{role}</label><input id={`plan-${role}`} type="number" min="0" max={role === 'Лид курса' ? 1 : 20} {...form.register(`plan.${role}`, { valueAsNumber: true })} /><small className="field-secondary">Максимум {role === 'Лид курса' ? 1 : 20}</small>{enhanced && plannedPositions(role, watchedPlan[role]).map(({ key, value }, index) =>
    <Select key={key} label={`${role} ${index + 1}`} value={value} onChange={next => setEditedTypes(current => ({ ...current, [key]: next }))} options={positionTypes} />)}</div>)}</div><div className="form-actions"><Button type="button" variant="outline" onClick={() => navigate(`/courses/${course.id}`)}>Отмена</Button><Button type="submit">Сохранить</Button></div></form></>;
}
export function CourseEditScreen() { const { id } = useParams(); const { db } = useRepository(); const course = db.courses.find(item => item.id === id); if (!course) return <NotFound />; return <CourseEditor key={course.id} course={course} />; }

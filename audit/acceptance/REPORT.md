# Приёмка требований после завершения прототипа

Дата: 2026-12-07. Проверка выполнена через локальный браузерный прототип. Старые Figma-макеты не использовались. Деплой не выполнялся.

| Требование | Статус | Доказательство |
|---|---|---|
| 1. Предустановка 2027 / Весна на главном экране и направлении в V1/V2 | PASS | `tests/requirements.spec.ts`, `tests/acceptance.spec.ts` |
| 2. Сброс фильтров с отображением всех курсов | PASS | `tests/requirements.spec.ts`, `tests/acceptance.spec.ts` |
| 3. Нет столбца статуса лида, есть галочка у оформленного лида | PASS | `tests/requirements.spec.ts`, `src/components/Planning.tsx` |
| 4. План = сотрудники + кандидаты + открытые вакансии | PASS | `tests/acceptance.spec.ts`, `src/domain/model.ts` |
| 5. Роль и тип оформления влияют только на аналитику | PASS | `src/components/Planning.tsx`, `tests/requirements.spec.ts` |
| 6. Клик по каждому сектору V2 открывает нужную детализацию | PASS | `tests/acceptance.spec.ts`, `src/components/Planning.tsx` |
| 7. Jira заполняет условия, ручное изменение сохраняется | PASS | `tests/requirements.spec.ts`, `tests/acceptance.spec.ts` |
| 8. Договор оформленного сотрудника берётся из справочника | PASS | `tests/requirements.spec.ts`, `src/data/seed.ts` |
| 9. LMS заполняет атрибуты курса | PASS | `tests/requirements.spec.ts`, `src/screens/CourseCreate.tsx` |
| 10. Назначения одного сотрудника на разных курсах независимы | PASS | `tests/requirements.spec.ts`, `src/screens/PersonEditor.tsx` |
| 11. Индивидуальные типы оформления сохраняются при повторном редактировании | PASS | `tests/acceptance.spec.ts`, `src/components/CourseEditor.tsx` |
| 12. Ручные изменения карточки сохраняются после повторного открытия | PASS | `tests/demo-flow.spec.ts`, `tests/acceptance.spec.ts` |

## Сквозные сценарии

- V1 — PASS. Создание курса с 8 позициями, заполнение позиции через Candy/Jira, сохранение и повторное открытие.
- V2 — PASS. Создание курса с 8 позициями, три индивидуальных типа оформления лекторов, повторное редактирование, заполнение карточки и ручное изменение данных.
- Контроль фильтров и трёх секторов аналитики V2 — PASS.

## Проверки сборки

- `npm run typecheck` — PASS.
- `npm run build` — PASS.
- Обновлены устаревшие `tests/demo-flow.spec.ts` и `tests/staffing-slots.spec.ts`.
- Добавлены `tests/acceptance.spec.ts` и `tests/requirements.spec.ts`.

Существующий полный набор содержит дополнительные responsive и исторические проверки, которые могут требовать дальнейшего обновления текстов и маршрутов. Приёмочные сценарии из этого отчёта проходят отдельно.

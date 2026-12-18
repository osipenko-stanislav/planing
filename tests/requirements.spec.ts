import {test, expect} from '@playwright/test';

test.use({channel: 'chrome', viewport: {width: 1440, height: 1000}});

test('default filters, reset, direction lead indicator and analytics filters', async ({page}) => {
  for (const version of ['v1', 'v2'] as const) {
    await page.goto('/');
    if (version === 'v2') await page.getByRole('link', {name: 'Включить версию 2', exact: true}).click();
    await expect.poll(() => page.url()).toMatch(/[?&]year=2027[&].*semester=%D0%92%D0%B5%D1%81%D0%BD%D0%B0/);
    const initialRows = await page.locator('.direction-group').count();
    await page.getByRole('button', {name: 'Сбросить фильтр «Год»'}).click();
    await page.getByRole('button', {name: 'Сбросить фильтр «Семестр»'}).click();
    expect(await page.locator('.direction-group').count()).toBeGreaterThanOrEqual(initialRows);
    await page.goto('/directions/mathematics');
    await expect(page).toHaveURL(/[?&]year=2027[&].*semester=%D0%92%D0%B5%D1%81%D0%BD%D0%B0/);
    await expect(page.locator('thead th').filter({hasText: 'Статус оформления лида'})).toHaveCount(0);
    await expect(page.locator('thead th')).toContainText(['Лид курса', 'План', 'Факт', 'Открыто']);
    await page.goto('/');
    const before = await page.locator('.direction-group').count();
    await page.getByLabel('Роль', {exact: true}).click();
    await page.getByRole('group', {name: 'Роль', exact: true}).getByRole('checkbox', {name: 'Лектор', exact: true}).click();
    expect(await page.locator('.direction-group').count()).toBe(before);
  }
});

test('Jira conditions, employee contract, LMS autofill and independent assignment data', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link', {name: 'Включить версию 2', exact: true}).click();
  await page.goto('/people/new?course=financial-math');
  await page.getByLabel('Карточка кандидата в Candy *', {exact: true}).fill('https://candy.example/candidates/1');
  await page.getByLabel('Jira-таска по кандидату', {exact: true}).fill('https://jira.example/browse/DEMO-1');
  await page.getByLabel('Заявка на пропуск', {exact: true}).focus();
  await expect(page.getByLabel('Условия оформления', {exact: true})).toHaveValue(/120 000/);
  await page.getByLabel('Условия оформления', {exact: true}).fill('Изменено вручную');
  await page.getByRole('button', {name: 'Сохранить', exact: true}).click();
  await page.getByRole('link', {name: 'Редактировать данные'}).click();
  await expect(page.getByLabel('Условия оформления', {exact: true})).toHaveValue('Изменено вручную');

  await page.goto('/people/new?course=financial-math');
  await page.locator('#positionType').click();
  await page.getByRole('option', {name: 'Оформлен', exact: true}).click();
  await page.getByLabel('Сотрудник', {exact: true}).click();
  await page.getByRole('option', {name: 'Ветров Артём Павлович', exact: true}).click();
  await expect(page.getByLabel('Вид договора', {exact: true})).toHaveValue('ТД');

  await page.goto('/courses/new');
  await page.locator('form .select-trigger').nth(4).click();
  await page.getByRole('option', {name: /Математическое моделирование/}).click();
  await expect(page.locator('form .select-trigger').nth(0)).toContainText('2027');
  await expect(page.locator('form .select-trigger').nth(1)).toContainText('Весна');
  await expect(page.locator('form .select-trigger').nth(2)).toContainText('МАГ');
  await expect(page.locator('input[name="intake"]')).toHaveValue('2027');

  await page.goto('/people/artem-vetrov?course=spring-2027-math');
  await page.getByRole('link', {name: 'Редактировать данные'}).click();
  await page.getByLabel('Заметки', {exact: true}).fill('Только на текущем курсе');
  await page.getByRole('button', {name: 'Сохранить', exact: true}).click();
  await expect(page.getByText('Только на текущем курсе')).toBeVisible();
  const snapshot = await page.evaluate(() => JSON.parse(localStorage.getItem('cu-staff-planning:v1')!));
  expect(snapshot.people.filter((p: any) => p.name === 'Ветров Артём Павлович')).toHaveLength(1);
  expect(snapshot.assignments.filter((a: any) => a.details?.notes === 'Только на текущем курсе').map((a: any) => a.courseId)).toEqual(['spring-2027-math']);
});

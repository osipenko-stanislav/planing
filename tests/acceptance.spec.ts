import {test, expect, type Page} from '@playwright/test';

test.use({channel: 'chrome', viewport: {width: 1440, height: 1000}});

async function choose(page: Page, index: number, name: string | RegExp) {
  await page.locator('form .select-trigger').nth(index).click();
  await page.getByRole('option', {name}).last().click();
}

async function scenario(page: Page, version: 'v1' | 'v2') {
  await page.goto('/');
  if (version === 'v2') await page.getByRole('link', {name: 'Включить версию 2', exact: true}).click();
  await page.locator('.toolbar-actions').getByRole('button', {name: 'Курс', exact: true}).click();
  await choose(page, 0, '2027');
  await choose(page, 1, 'Весна');
  await choose(page, 2, 'МАГ');
  await choose(page, 3, 'Математика');
  await choose(page, 4, /Математическое моделирование/);
  await choose(page, 5, 'Новый');
  for (const [label, value] of [['Лид курса', '1'], ['Автор курса', '1'], ['Лектор', '3'], ['Семинарист', '2'], ['Ассистент', '1']]) await page.getByLabel(label, {exact: true}).fill(value);
  if (version === 'v2') for (const [label, value] of [['Лектор 1', 'Оформлен'], ['Лектор 2', 'Переоформление'], ['Лектор 3', 'Новый найм']]) {
    await page.getByLabel(label, {exact: true}).click();
    await page.getByRole('option', {name: value, exact: true}).click();
  }
  await page.getByRole('button', {name: 'Добавить курс', exact: true}).click();
  await expect(page.locator('.vacancy-row')).toHaveCount(8);
  await expect(page.locator('.person-row')).toHaveCount(0);
  const id = new URL(page.url()).pathname.split('/').at(-1)!;
  const stored = await page.evaluate(courseId => {
    const db = JSON.parse(localStorage.getItem('cu-staff-planning:v1')!);
    return db.assignments.filter((item: {courseId: string}) => item.courseId === courseId);
  }, id);
  expect(stored).toHaveLength(8);
  if (version === 'v2') expect(stored.filter((item: {role: string}) => item.role === 'Лектор').map((item: {positionType: string}) => item.positionType)).toEqual(['Оформлен', 'Переоформление', 'Новый найм']);
  if (version === 'v2') {
    await page.getByRole('link', {name: 'Редактировать курс', exact: true}).click();
    await expect(page.getByLabel('Лектор 1', {exact: true})).toContainText('Оформлен');
    await expect(page.getByLabel('Лектор 2', {exact: true})).toContainText('Переоформление');
    await expect(page.getByLabel('Лектор 3', {exact: true})).toContainText('Новый найм');
    await page.getByRole('button', {name: 'Сохранить', exact: true}).click();
  }
  await page.getByRole('link', {name: 'Заполнить вакансию: Автор курса, 1', exact: true}).click();
  await page.getByLabel('Карточка кандидата в Candy *', {exact: true}).fill('https://candy.example/candidates/1');
  await page.getByLabel('Jira-таска по кандидату', {exact: true}).fill('https://jira.example/browse/DEMO-1');
  await page.getByLabel('Заявка на пропуск', {exact: true}).focus();
  await expect(page.getByLabel('Статус найма', {exact: true})).toHaveValue('Оффер принят');
  await page.getByLabel('Личная почта', {exact: true}).fill('acceptance@example.com');
  await page.getByRole('button', {name: 'Сохранить', exact: true}).click();
  await page.getByRole('link', {name: 'Редактировать данные'}).click();
  await expect(page.getByLabel('Личная почта', {exact: true})).toHaveValue('acceptance@example.com');
  await page.goto('/courses/' + id);
  await expect(page.locator('.person-row')).toHaveCount(1);
  await expect(page.locator('.vacancy-row')).toHaveCount(7);
  await expect(page.locator('.gauge-legend b')).toHaveText(['0','1','7']);
}

test('V1 end-to-end course and candidate scenario', async ({page}) => scenario(page, 'v1'));
test('V2 end-to-end course, individual types and candidate scenario', async ({page}) => scenario(page, 'v2'));

test('filters, analytics and V2 sector details', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', {name: 'Сбросить фильтр «Год»'}).click();
  await page.getByRole('button', {name: 'Сбросить фильтр «Семестр»'}).click();
  expect(await page.locator('.direction-group').count()).toBeGreaterThan(0);
  await page.getByRole('link', {name: 'Включить версию 2', exact: true}).click();
  for (const [label, text] of [['Сектор сотрудников', 'Сотрудники'], ['Сектор кандидатов', 'Кандидаты'], ['Сектор вакансий', 'Вакансии']]) {
    await page.getByLabel(label, {exact: true}).click();
    await expect(page.getByRole('dialog')).toContainText(text);
    await page.getByRole('dialog').getByRole('button').first().click();
  }
});

import { test, expect } from '@playwright/test';
test.use({ channel: 'chrome' });

test('course plan creates, persists and reduces empty positions', async ({ page }) => {
  await page.goto('/courses/financial-math/edit');
  await page.locator('#plan-Лектор').fill('2');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/courses\/financial-math$/);
  await page.reload();
  const group = page.locator('tbody').filter({hasText:'Лектор'});
  await expect(group.locator('.vacancy-row')).toHaveCount(1);
  await expect(group.locator('.person-row')).toHaveCount(1);
  await expect(page.locator('.gauge-legend b')).toHaveText(['1','0','3']);
  await page.getByRole('link', { name: 'Редактировать курс', exact: true }).click();
  await page.locator('#plan-Лектор').fill('1');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(group.locator('.vacancy-row')).toHaveCount(0);
  await expect(group.locator('.person-row')).toHaveCount(1);
});

test('completed role has a checkmark and zero-plan roles are hidden', async ({ page }) => {
  await page.goto('/courses/financial-math/edit');
  await page.locator('#plan-Лектор').fill('1');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/courses\/financial-math$/);
  await expect(page.locator('tbody').filter({hasText:'Лектор'}).getByLabel('Комплект')).toHaveCount(1);
  await expect(page.locator('.role-row').filter({hasText:'Автор курса'})).toHaveCount(0);
});

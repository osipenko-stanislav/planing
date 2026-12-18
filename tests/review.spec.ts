import { expect, test, type Page } from '@playwright/test';
test.use({channel:'chrome'});
const course = '/courses/spring-2027-math';
const save = (p:Page) => p.getByRole('button',{name:'Сохранить',exact:true}).click();
async function choose(p:Page, label:string, option:string) {
  await p.getByLabel(label,{exact:true}).click();
  await p.getByRole('option',{name:option,exact:true}).click();
}

test('V1 dashboards are static, V2 details reset and filters never create vacancies',async({page:p})=>{
  await p.goto('/2');
  await p.getByLabel('Сектор кандидатов').click();
  await expect(p.locator('[aria-pressed=true]')).toHaveText('Кандидаты');
  await p.keyboard.press('Escape');
  await p.locator('.card-title-button').click();
  await expect(p.locator('[aria-pressed=true]')).toHaveText('Все');
  await expect(p.locator('.gauge [role=button] button')).toHaveCount(0);
  await p.goto('/2?course=spring-2027-math&employmentType=ГПД');
  await expect(p.locator('.gauge-legend b')).toHaveText(['1','0','0']);
  for (const url of ['/','/directions/mathematics',course]){
    await p.goto(url);
    await expect(p.locator('.staffing-card')).toBeVisible();
    await expect(p.locator('.staffing-card :is(button,[tabindex],[role=button])')).toHaveCount(0);
    await p.locator('.gauge').click();
    await expect(p.getByRole('dialog')).toHaveCount(0);
  }
});

test('V2 profile, combined filters and saved list context',async({page:p})=>{
  await p.goto('/2');
  await p.getByRole('link',{name:'База кандидатов'}).click();
  const search = p.getByLabel('Поиск по ФИО');
  await search.fill('вЕТров');
  for(const [filter,text] of [['Роль','Лектор'],['Курс','Финансовая математика']]){
    await p.getByLabel(filter,{exact:true}).click();
    await p.getByRole('checkbox',{name:new RegExp(text)}).first().click();
    await p.keyboard.press('Escape');
  }
  await expect(p.locator('tbody tr')).toHaveCount(1);
  await p.locator('tbody td').nth(1).click();
  await p.getByText('Редактировать данные',{exact:true}).click();
  await choose(p,'Действующий исполнитель','Нет');
  await expect(p.getByLabel('Текущая должность')).toHaveCount(0);
  await choose(p,'Действующий исполнитель','Да');
  await p.getByLabel('Текущая должность').fill('Доцент');
  await save(p);
  await p.reload();
  await expect(p.getByText('Доцент')).toBeVisible();
  await p.getByRole('tab',{name:'Курсы'}).click();
  await expect(p.locator('tbody tr')).toHaveCount(5);
  await p.locator('.breadcrumbs a').click();
  await expect(search).toHaveValue('вЕТров');
  await search.fill('zzz');
  await expect(p.getByText(/Кандидаты не найдены/)).toBeVisible();
  await p.getByText('Сбросить фильтры').click();
  await expect(p.locator('tbody tr')).toHaveCount(16);
  await p.getByLabel('Следующая страница').click();
  await expect(p.locator('tbody tr')).toHaveCount(1);
});

test('V2 type, load, payment and removal apply to one assignment',async({page:p})=>{
  await p.goto('/2');
  await p.waitForSelector('h1');
  await p.goto(course);
  await choose(p,'Тип оформления · Лектор 1','Переоформление (ДС)');
  await p.reload();
  await p.locator('.person-row').filter({hasText:'Ветров'}).locator('.person-link').click();
  await expect(p.locator('dd').first()).toHaveText('Переоформление (ДС)');
  await p.getByLabel('Редактировать данные').click();
  await p.locator('#tworkUrl').fill('https://t-work.example/42');
  await p.locator('#pairs').fill('7');
  await p.getByLabel('Условия оплаты').fill('5 000 ₽ за пару');
  await save(p);
  await expect(p.locator('.person-heading')).toBeVisible();
  await p.goto('/2/candidates/artem-vetrov?tab=courses');
  await expect(p.getByText('5 000 ₽ за пару')).toHaveCount(1);
  await expect(p.locator('tbody tr').filter({hasText:'Математическое моделирование'}).locator('td').nth(3)).toHaveText('7');
  await p.goto('/people/artem-vetrov?course=financial-math');
  await expect(p.locator('dd').first()).toHaveText('Оформлен');
  await p.getByLabel('Удалить карточку').click();
  await p.getByText('Удалить',{exact:true}).click();
  await expect(p.locator('.vacancy-row')).toHaveCount(3);
  await p.goto('/2/candidates/artem-vetrov?tab=courses');
  await expect(p.locator('tbody tr')).toHaveCount(4);
});

for (const home of ['/','/2']) test('zero plan, growth, protected shrink and reload '+home,async({page:p})=>{
  await p.goto(home);
  await p.locator('.toolbar-actions .button-primary').click();
  await p.locator('form .select-trigger').nth(4).click();
  await p.getByRole('option',{name:/Математическое моделирование/}).first().click();
  await p.getByRole('button',{name:'Добавить курс'}).click();
  await expect(p.locator('.team-table')).toBeVisible();
  await expect(p.locator('tbody tr')).toHaveCount(0);
  await p.getByRole('link',{name:'Редактировать курс',exact:true}).click();
  await p.locator('#plan-Лектор').fill('3');
  await save(p);
  await expect(p.locator('.vacancy-row')).toHaveCount(3);
  await p.reload();
  await expect(p.locator('.vacancy-row')).toHaveCount(3);
  await p.goto(course+'/edit');
  await p.locator('#plan-Лектор').fill('1');
  await save(p);
  await expect(p.getByText(/Нельзя уменьшить/)).toBeVisible();
  await p.reload();
  await expect(p.locator('#plan-Лектор')).toHaveValue('2');
});

test('cancellation releases one place without removing the candidate or duplicating rows',async({page:p})=>{
  await p.goto('/2');
  await p.waitForSelector('h1');
  await p.goto(course);
  await choose(p,'Тип оформления · Ассистент 1','Переоформление (ДС)');
  await p.locator('.person-row').filter({hasText:'Родникова'}).locator('.person-edit').click();
  await p.locator('#status').click();
  await p.getByRole('option',{name:'Оформление отменено',exact:true}).click();
  await save(p);
  await expect(p.getByText('Укажи запрос в T-work')).toBeVisible();
  await p.locator('#tworkUrl').fill('https://t-work.example/1');
  await save(p);
  await expect(p.locator('.person-heading')).toBeVisible();
  await p.goto(course);
  await expect(p.locator('.person-row')).toHaveCount(4);
  await expect(p.locator('.vacancy-row')).toHaveCount(1);
  await expect(p.locator('.gauge-legend b')).toHaveText(['3','1','1']);
  await p.goto('/2/candidates/alina-rodnikova?tab=courses');
  await expect(p.getByText('Оформление отменено')).toBeVisible();
});

test('legacy duplicate vacancy and real appointment coexist safely on load',async({page:p})=>{
  await p.goto('/courses/financial-math/edit');
  await save(p);
  await expect(p.locator('.team-table')).toBeVisible();
  await p.evaluate(()=>{
    const key = 'cu-staff-planning:v1';
    const db = JSON.parse(localStorage[key]);
    const slot = db.assignments.find((a:{personId:string|null}) => !a.personId);
    const legacy = {...db.people[0],id:'placeholder', name:'',employeeId:'',status:'Создан',email:'',telegram:'',employmentType:'',employmentCondition:'',profile:undefined};
    db.people.push(legacy);
    db.assignments.push({...slot,id:'old',courseId:'financial-math',role:'Лектор',personId:legacy.id});
    localStorage[key] = JSON.stringify(db);
  });
  await p.reload();
  const lecturers = p.locator('tbody').filter({hasText:'Лектор'});
  await expect(lecturers.locator('.person-row')).toHaveCount(1);
  await expect(lecturers.locator('.vacancy-row')).toHaveCount(0);
  await expect(lecturers).toContainText('Ветров');
});

test('V2 gauge selects the category under the pointer and opens all from the middle', async ({page:p})=>{
  await p.goto('/2');
  const gauge = p.locator('.gauge-overview');
  for (const [x,y,category] of [[70,60,'Сотрудники'],[170,20,'Кандидаты'],[300,120,'Вакансии'],[160,120,'Все']] as const) {
    await gauge.click({position:{x,y}});
    await expect(p.locator('[aria-pressed=true]')).toHaveText(category);
    await p.keyboard.press('Escape');
  }
});

test('V2 typing a new plan does not reset existing position types',async({page:p})=>{
  await p.goto('/2');
  await p.waitForSelector('h1');
  await p.goto('/courses/financial-math/edit');
  await p.locator('#plan-Лектор').fill('0');
  await p.locator('#plan-Лектор').fill('2');
  await expect(p.getByLabel('Лектор 1',{exact:true})).toContainText('Оформлен');
  await choose(p,'Лектор 2','Самопоиск');
  await save(p);
  await expect(p.getByLabel('Тип оформления · Лектор 2')).toContainText('Самопоиск');
  await p.reload();
  await expect(p.getByLabel('Тип оформления · Лектор 1')).toContainText('Оформлен');
});

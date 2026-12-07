import { chromium } from '@playwright/test'; import fs from 'node:fs';
const b=await chromium.launch({headless:true,channel:'chrome'}); const out=[];
async function choose(p, current, option){await p.getByRole('button',{name:current,exact:true}).click(); await p.getByRole('option',{name:option,exact:true}).click();}
async function create(version){const c=await b.newContext({viewport:{width:1440,height:1000}}); const p=await c.newPage(); await p.goto('http://127.0.0.1:5173/'); if(version==='v2'){await p.getByRole('link',{name:'Включить версию 2'}).click(); await p.waitForTimeout(100);} await p.goto('http://127.0.0.1:5173/courses/new');
 const buttons=()=>p.locator('form button.select-trigger'); const n=await buttons().count();
 // year, semester, level, direction, course, launch
 await buttons().nth(0).click(); await p.getByRole('option',{name:'2027',exact:true}).click();
 await buttons().nth(1).click(); await p.getByRole('option',{name:'Весна',exact:true}).click();
 await buttons().nth(2).click(); await p.getByRole('option',{name:'МАГ',exact:true}).click();
 await buttons().nth(3).click(); await p.getByRole('option',{name:'Математика',exact:true}).click();
 await buttons().nth(4).click(); await p.getByRole('option',{name:'Бизнес математика',exact:true}).click();
 await buttons().nth(5).click(); await p.getByRole('option',{name:'Новый',exact:true}).click();
 const nums=p.locator('input[type=number]'); await nums.nth(0).fill('1'); await nums.nth(1).fill('1'); await nums.nth(2).fill('1'); await nums.nth(3).fill('1');
 if(version==='v2'){for(const [i,v] of [[4,'1'],[5,'1'],[6,'3'],[7,'2'],[8,'1']]) await nums.nth(i).fill(v);}
 await p.getByRole('button',{name:'Добавить курс',exact:true}).click(); await p.waitForTimeout(100); const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('cu-staff-planning:v1'))); const course=data.courses.at(-1); const assigned=data.assignments.filter(a=>a.courseId===course.id); out.push({scenario:`create-${version}`,url:p.url(),course,assignments:assigned.map(a=>({role:a.role,positionType:a.positionType})),counts:{people:data.people.length,assignments:data.assignments.length}}); await p.screenshot({path:`audit/follow-up/screenshots/create-${version}.png`,fullPage:true}); await c.close();}
await create('v1'); await create('v2');
// v2 real navigation and employment tabs
const c=await b.newContext({viewport:{width:1440,height:1000}}); const p=await c.newPage(); await p.goto('http://127.0.0.1:5173/'); await p.getByRole('link',{name:'Включить версию 2'}).click(); await p.waitForTimeout(100); await p.goto('http://127.0.0.1:5173/'); const v2=await p.evaluate(()=>sessionStorage.getItem('cu-staff-planning:prototype-version')); await p.getByRole('link',{name:'Математическое моделирование',exact:true}).click(); const courseUrl=p.url(); await p.getByRole('link',{name:/Ветров Артём Павлович/}).first().click(); const employment={}; for(const label of ['Актуальная занятость','Архив','Будущая занятость']){await p.getByRole('tab',{name:label}).click(); employment[label]=await p.locator('.related-courses').innerText(); await p.screenshot({path:`audit/follow-up/screenshots/employment-${label.replaceAll(' ','-')}.png`,fullPage:true});} out.push({scenario:'v2-real-navigation-employment',version:v2,courseUrl,personUrl:p.url(),employment}); await c.close();
fs.writeFileSync('audit/follow-up/test-results/results.json',JSON.stringify(out,null,2)); await b.close();

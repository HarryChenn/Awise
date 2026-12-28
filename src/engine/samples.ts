import { Habit, HABITS } from './habits';
import { dateToDays, Profile } from './profile';

/**
 * 编出来的八个人，界面上一律标明是示例。
 * 每人写成 [答案, 在意程度]，没写在意程度的按「在意」。
 */
type Answer = number | [number, number];
type Draft = Partial<Omit<Profile, 'answers' | 'weights' | 'movein'>> &
  Record<Habit, Answer> & { id: string; zh: string; en: string; date: string; zhArea: string; enArea: string };

const DRAFTS: Draft[] = [
  {
    id: 'smp01', zh: '小满', en: 'Maya', paint: 1, date: '2027-08-01', zhArea: '离学校走路十分钟', enArea: '10 min walk to campus',
    budget: 950, mates: 1, room: 1, year: 3, gender: 1,
    sleep: [0, 2], wake: 0, clean: [0, 2], cook: 0, guests: 1, music: 1, pets: [1, 0], share: 1, smoke: [3, 2], drink: 2, social: 1, study: 0,
  },
  {
    id: 'smp02', zh: '阿哲', en: 'Leo', paint: 3, date: '2027-08-15', zhArea: '市中心', enArea: 'Downtown',
    budget: 1100, mates: 2, room: 3, year: 5, gender: 2,
    sleep: 4, wake: 4, clean: [2, 0], cook: 3, guests: 3, music: [3, 2], pets: 1, share: 0, smoke: 1, drink: 0, social: 0, study: [2, 0],
  },
  {
    id: 'smp03', zh: '桃子', en: 'Peach', paint: 5, date: '2027-07-20', zhArea: '地铁站附近', enArea: 'Near the train',
    budget: 850, mates: 2, room: 3, year: 4, gender: 1, sameGender: true,
    sleep: 2, wake: 2, clean: 1, cook: 1, guests: 2, music: 2, pets: [0, 2], share: 1, smoke: [2, 2], drink: 1, social: 0, study: 1,
  },
  {
    id: 'smp04', zh: '老周', en: 'Sam', paint: 6, date: '2027-09-01', zhArea: '安静一点的小区', enArea: 'A quiet street',
    budget: 800, mates: 1, room: 1, year: 6, gender: 2,
    sleep: 1, wake: 0, clean: 1, cook: 0, guests: [0, 2], music: [0, 2], pets: 2, share: 3, smoke: 3, drink: 3, social: 3, study: 0,
  },
  {
    id: 'smp05', zh: '七七', en: 'Kiki', paint: 4, date: '2027-08-10', zhArea: '哪里都行', enArea: 'Anywhere',
    budget: 700, mates: 3, room: 2, year: 2, gender: 1,
    sleep: 3, wake: 3, clean: 3, cook: 2, guests: 2, music: 2, pets: 1, share: 0, smoke: 1, drink: 1, social: 0, study: [3, 0],
  },
  {
    id: 'smp06', zh: '林屿', en: 'Noah', paint: 7, date: '2027-08-05', zhArea: '离学校近', enArea: 'Close to campus',
    budget: 1000, mates: 1, room: 1, year: 5, gender: 2,
    sleep: 1, wake: 1, clean: [1, 2], cook: 1, guests: 1, music: 1, pets: 3, share: 1, smoke: [2, 2], drink: 1, social: 2, study: 0,
  },
  {
    id: 'smp07', zh: '小北', en: 'Remy', paint: 2, date: '2027-08-20', zhArea: '市中心', enArea: 'Downtown',
    budget: 1200, mates: 1, room: 1, year: 6, gender: 3,
    sleep: 2, wake: 1, clean: 1, cook: 0, guests: 2, music: 2, pets: 0, share: 2, smoke: 0, drink: 0, social: 1, study: 2,
  },
  {
    id: 'smp08', zh: '苏苏', en: 'Iris', paint: 0, date: '2027-07-28', zhArea: '离学校走路十分钟', enArea: '10 min walk to campus',
    budget: 900, mates: 1, room: 3, year: 4, gender: 1,
    sleep: 1, wake: 1, clean: 1, cook: 1, guests: 1, music: 1, pets: 1, share: 1, smoke: 2, drink: 1, social: 1, study: 1,
  },
];

const pair = (a: Answer): [number, number] => (Array.isArray(a) ? a : [a, 1]);

export const samples = (lang: 'zh' | 'en'): Profile[] =>
  DRAFTS.map((d) => ({
    id: d.id,
    name: lang === 'zh' ? d.zh : d.en,
    paint: d.paint ?? 0,
    answers: HABITS.map((h) => pair(d[h])[0]),
    weights: HABITS.map((h) => pair(d[h])[1]),
    budget: d.budget ?? null,
    currency: 0,
    movein: dateToDays(d.date),
    mates: d.mates ?? null,
    room: d.room ?? 0,
    gender: d.gender ?? 0,
    sameGender: d.sameGender ?? false,
    year: d.year ?? 0,
    area: lang === 'zh' ? d.zhArea : d.enArea,
    contact: '',
  }));

export const isSample = (id: string) => DRAFTS.some((d) => d.id === id);

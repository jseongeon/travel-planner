import { expect, test } from 'vitest'
import html from '../../index.html?raw'

// 배포되는 화면은 index.html 하나라, 그 안의 함수를 꺼내 확인한다
const source = (name: string) => html.replace(/\r/g, '').match(new RegExp(`    function ${name}\\([\\s\\S]*?\\n    }\\n`))![0]
const merge3 = new Function(`${source('isSame')}${source('merge3')}return merge3`)()

const base = [{ id: 'a', votes: ['x'] }, { id: 'b', votes: [] }]

test('동시에 고친 내용이 둘 다 남는다', () => {
  const mine = [{ id: 'new', votes: [] }, { id: 'a', votes: ['x', 'me'] }, { id: 'b', votes: [] }]
  const theirs = [{ id: 'a', votes: ['x', 'friend'] }, { id: 'b', votes: ['friend'] }, { id: 'c', votes: [] }]
  expect(merge3(base, mine, theirs)).toEqual([
    { id: 'new', votes: [] }, { id: 'a', votes: ['x', 'friend', 'me'] }, { id: 'b', votes: ['friend'] }, { id: 'c', votes: [] },
  ])
})

test('지운 것은 되살아나지 않는다', () => {
  expect(merge3(base, [base[0]], [...base, { id: 'c', votes: [] }]).map((x: { id: string }) => x.id)).toEqual(['a', 'c'])
  expect(merge3(base, [{ id: 'a', votes: [] }, base[1]], [base[1]]).map((x: { id: string }) => x.id)).toEqual(['b'])
})

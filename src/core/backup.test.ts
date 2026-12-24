import { expect, it } from 'vitest'
import { openBackup, packBackup } from './backup'
import { createDoc, createProject } from './factory'

const project = createProject('Été 2026', createDoc({}))
const photo = {
  id: 'a',
  width: 4,
  height: 3,
  palette: ['#fff'],
  createdAt: 1,
  original: 0,
  proxy: 1,
}
const make = () =>
  packBackup({ drafts: [{ project, thumbnail: null }], photos: [photo] }, [
    new Blob(['the original'], { type: 'image/heic' }),
    new Blob(['small'], { type: 'image/jpeg' }),
  ])

it('gives back exactly what went in', async () => {
  const { contents, read } = await openBackup(make())
  expect(contents.drafts).toEqual([{ project, thumbnail: null }])
  expect(contents.photos).toEqual([photo])
  const original = await read(0)
  expect(original.type).toBe('image/heic')
  expect(await original.text()).toBe('the original')
  expect(await (await read(1)).text()).toBe('small')
})

it('refuses other files, cut-off copies and backups from newer versions', async () => {
  await expect(openBackup(new Blob(['PK\u0003\u0004 a zip file']))).rejects.toThrow(
    'isn’t a backup',
  )
  await expect(openBackup(new Blob([]))).rejects.toThrow('isn’t a backup')
  const whole = make()
  await expect(openBackup(whole.slice(0, whole.size - 1))).rejects.toThrow('incomplete')
  await expect(openBackup(whole.slice(0, 40))).rejects.toThrow('incomplete')
  const newer = (await whole.text()).replace('"version":1', '"version":2')
  await expect(openBackup(new Blob([newer]))).rejects.toThrow('newer version')
})

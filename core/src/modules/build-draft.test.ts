// The pages a build's tries read live are kept for that build's later tries, never for another
// build's, and a read that failed is read again.
import { expect, it } from 'vitest'
import { readOnce } from './build-draft.ts'

it('keeps a page a build’s try read for its later tries', async () => {
  let reads = 0
  const read = async () => ({ text: `read ${++reads}` })
  const first = await readOnce('k_one', 'open reader https://boards.example/', read)
  const again = await readOnce('k_one', 'open reader https://boards.example/', read)
  const other = await readOnce('k_two', 'open reader https://boards.example/', read)
  expect(first).toEqual({ page: { text: 'read 1' }, reused: false })
  expect(again).toEqual({ page: { text: 'read 1' }, reused: true })
  expect(other).toEqual({ page: { text: 'read 2' }, reused: false })
  // what a try does to the page it was handed never reaches the next
  ;(again.page as { text: string }).text = 'changed'
  expect((await readOnce('k_one', 'open reader https://boards.example/', read)).page).toEqual({
    text: 'read 1',
  })
})

it('never keeps a read that failed', async () => {
  let reads = 0
  const read = async () => {
    if (++reads === 1) throw new Error('Not found')
    return { text: 'there now' }
  }
  await expect(readOnce('k_three', 'open reader https://down.example/', read)).rejects.toThrow()
  expect(await readOnce('k_three', 'open reader https://down.example/', read)).toEqual({
    page: { text: 'there now' },
    reused: false,
  })
})

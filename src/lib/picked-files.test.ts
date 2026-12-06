import { describe, expect, it } from 'vitest'

import { dirOf, entriesOf, filesOfDrop, fromEntries, fromFileList, isJunk, withParents } from './picked-files'

/** A file as a drop holds it. */
const fileEntry = (name: string) => ({
  isFile: true,
  isDirectory: false,
  name,
  file: (resolve: (file: File) => void) => resolve(new File(['x'], name)),
})

/** A folder as a drop holds it. Its reader hands out two entries at a time, as a browser hands out a hundred. */
const folderEntry = (name: string, children: object[]) => ({
  isFile: false,
  isDirectory: true,
  name,
  createReader: () => {
    let given = 0
    return {
      readEntries: (resolve: (batch: object[]) => void) => {
        resolve(children.slice(given, given + 2))
        given += 2
      },
    }
  },
})

/** A folder nobody may read. */
const lockedEntry = (name: string) => ({
  isFile: false,
  isDirectory: true,
  name,
  createReader: () => ({ readEntries: (_resolve: unknown, reject: (error: Error) => void) => reject(new Error('denied')) }),
})

const entries = (list: object[]): FileSystemEntry[] => list as unknown as FileSystemEntry[]

/** What a drop event carries: the entries, and the plain list a browser also gives, where a folder is one item. */
const drop = (list: object[], listed: File[]): DataTransfer =>
  ({ items: list.map(entry => ({ kind: 'file', webkitGetAsEntry: () => entry })), files: listed }) as unknown as DataTransfer

const board = folderEntry('Board rev B', [
  fileEntry('bom.csv'),
  fileEntry('.DS_Store'),
  folderEntry('gerbers', [fileEntry('top.gtl'), fileEntry('bottom.gbl'), fileEntry('drill.drl')]),
  folderEntry('docs', [folderEntry('empty', [])]),
])

describe('isJunk', () => {
  it('knows what an operating system leaves in folders', () => {
    for (const name of ['.DS_Store', 'Thumbs.db', 'desktop.ini', '._photo.jpg']) expect(isJunk(name), name).toBe(true)
    for (const name of ['notes.txt', '.gitignore', 'DS_Store.txt']) expect(isJunk(name), name).toBe(false)
  })
})

describe('dirOf', () => {
  it('gives the folders above a file', () => {
    expect(dirOf('Photos/2026/img.jpg')).toBe('Photos/2026')
    expect(dirOf('img.jpg')).toBe('')
  })
})

describe('withParents', () => {
  it('lists every folder above a folder too, the shallow ones first', () => {
    expect(withParents(['a/b/c', 'a/d'])).toEqual(['a', 'a/b', 'a/d', 'a/b/c'])
    expect(withParents([])).toEqual([])
  })
})

describe('fromFileList', () => {
  it('reads the folder of each file a folder picker gives', () => {
    const inside = Object.defineProperty(new File(['x'], 'top.gtl'), 'webkitRelativePath', { value: 'Board/gerbers/top.gtl' })
    const picked = fromFileList([inside, new File(['x'], 'bom.csv'), new File(['x'], '.DS_Store')])
    expect(picked.files.map(({ file, dir }) => [file.name, dir])).toEqual([
      ['top.gtl', 'Board/gerbers'],
      ['bom.csv', ''],
    ])
    expect(picked.dirs).toEqual(['Board', 'Board/gerbers'])
  })
})

describe('fromEntries', () => {
  it('walks dropped folders all the way down, past what one read hands out', async () => {
    const picked = await fromEntries(entries([board, fileEntry('readme.txt')]))
    expect(picked.files.map(({ file, dir }) => [file.name, dir])).toEqual([
      ['bom.csv', 'Board rev B'],
      ['top.gtl', 'Board rev B/gerbers'],
      ['bottom.gbl', 'Board rev B/gerbers'],
      ['drill.drl', 'Board rev B/gerbers'],
      ['readme.txt', ''],
    ])
  })

  it('keeps the folders with nothing in them', async () => {
    expect((await fromEntries(entries([board]))).dirs).toEqual(['Board rev B', 'Board rev B/docs', 'Board rev B/gerbers', 'Board rev B/docs/empty'])
  })
})

describe('entriesOf', () => {
  it('takes the entries of a drop', () => {
    expect(entriesOf(drop([board], []))).toEqual([board])
  })

  it('has nothing to give where a browser has no entries', () => {
    expect(entriesOf({ items: [], files: [] } as unknown as DataTransfer)).toBeNull()
    expect(entriesOf({ items: [{ kind: 'file' }], files: [] } as unknown as DataTransfer)).toBeNull()
  })
})

describe('filesOfDrop', () => {
  it('gives every file inside a dropped folder, and the files dropped beside it', async () => {
    const files = await filesOfDrop(drop([board, fileEntry('readme.txt')], [new File([], 'Board rev B'), new File(['x'], 'readme.txt')]))
    expect(files.map(file => file.name)).toEqual(['bom.csv', 'top.gtl', 'bottom.gbl', 'drill.drl', 'readme.txt'])
  })

  it('gives nothing for a folder with nothing in it', async () => {
    expect(await filesOfDrop(drop([folderEntry('Empty', [])], [new File([], 'Empty')]))).toEqual([])
  })

  it('takes the plain list where a browser has no entries', async () => {
    const transfer = { items: [], files: [new File(['x'], 'bom.csv'), new File(['x'], '.DS_Store')] } as unknown as DataTransfer
    expect((await filesOfDrop(transfer)).map(file => file.name)).toEqual(['bom.csv'])
  })

  it('goes on with the plain list when a folder can’t be read', async () => {
    const listed = [new File([], 'Private')]
    expect(await filesOfDrop(drop([lockedEntry('Private')], listed))).toEqual(listed)
  })
})

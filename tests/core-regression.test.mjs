import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { element, GM_setValue, hidden, listeners, observers, page, storage, tick, timing } from './mock-page.mjs'

// 将同一时间窗内的多次调用合并为最后一次执行，时机由测试显式控制。
let delayed = false
let flush
timing.throttle = (fn) => (...args) => {
    if (!delayed) return fn(...args)
    flush = () => fn(...args)
}
const { UidFilter, uidFromSpaceUrl } = await import('@/modules/filters/core/uid')
const { coreCheck } = await import('@/modules/filters/core/core')
const { showEle } = await import('@/utils/tool')

beforeEach(() => storage.clear())

test('空间地址不能借助路径回退、更换域名、控制字符或反斜杠把来源指向另一账号', () => {
    const base = 'https://space.bilibili.com/111/'
    for (const path of ['../222', '.%2e/222', '%2E./222', '%2e%2E/222', '..\\222', 'a/../../222', '.\t./222']) {
        assert.equal(new URL(base + path).pathname, '/222')
        assert.equal(uidFromSpaceUrl(base + path), undefined)
    }
    for (const link of ['//space.bilibili.com@invalid.test/11', '//space.bilibili.com/11%2f12', 123, {}, null]) {
        assert.equal(uidFromSpaceUrl(link), undefined)
    }
    assert.equal(uidFromSpaceUrl(base + 'dynamic?link=../222#../222'), '111')
    assert.equal(uidFromSpaceUrl(base + '..\u0000'), undefined)
    assert.equal(uidFromSpaceUrl(' //SPACE.BILIBILI.COM/00111#222 '), '111')
})

test('跨标签更新去重，同名单订阅者都刷新，失焦期间漏掉的通知在聚焦或启用时补读', async () => {
    const filter = new UidFilter('video')
    const key = filter.editor(() => {}).id
    const focus = []
    const updates = []
    const refresh = () => updates.push('main')
    globalThis.window = { addEventListener: (type, fn) => { if (type === 'focus') focus.push(fn) } }
    try {
        filter.load(refresh)
        filter.load(refresh)
        filter.load(() => updates.push('other'))
        filter.enable()
        assert.equal(listeners.get(key).size, 1)
        assert.equal(focus.length, 1)
        GM_setValue(key, ['111'], true)
        GM_setValue(key, ['0111', 111], true)
        assert.deepEqual(updates, ['main', 'other'])
        await assert.rejects(filter.check({}, () => '111'))
        storage.set(key, ['222'])
        focus[0]()
        assert.deepEqual(updates, ['main', 'other', 'main', 'other'])
        await filter.check({}, () => '111')
        await assert.rejects(filter.check({}, () => '222'))
        filter.disable()
        storage.set(key, ['333'])
        filter.enable()
        await filter.check({}, () => '222')
        await assert.rejects(filter.check({}, () => '333'))
    } finally {
        delete globalThis.window
    }
})

test('同名单两个实例先后操作，菜单、内存和持久化保持一致', async () => {
    const a = new UidFilter('article')
    const b = new UidFilter('article')
    a.enable()
    b.enable()
    const add = []
    a.addMenu(add, 111, '模拟昵称', () => {})
    add[0].fn()
    await tick()
    await assert.rejects(b.check({}, () => '111'))
    const remove = []
    b.addMenu(remove, '111', '改名后', () => {})
    assert.match(remove[0].name, /^解除屏蔽/)
    remove[0].fn()
    await tick()
    await a.check({}, () => '111')
    assert.deepEqual(storage.get('global-article-author-uid-filter-value'), [])
})

test('动画帧延后执行不能覆盖解除屏蔽、复用后的新结果或另一列表', async () => {
    const prior = globalThis.requestAnimationFrame
    const frames = []
    globalThis.requestAnimationFrame = (fn) => frames.push(fn)
    const reject = [{ check: () => Promise.reject() }, () => true]
    try {
        for (const mode of ['sign', 'style']) {
            const first = element()
            const reused = element()
            const other = element()
            await coreCheck([first, reused, other], true, mode, [reject])
            showEle(first, mode)
            await coreCheck([reused], true, mode, [])
            for (const fn of frames.splice(0).reverse()) fn()
            assert.deepEqual([first, reused, other].map(hidden), [false, false, true])
            assert.equal(first.hasAttribute('visited'), false)
        }
    } finally {
        globalThis.requestAnimationFrame = prior
    }
})

test('同一节流窗口内保留其他列表及未被替换的元素，只执行每张卡片的最新检查', async () => {
    const a = element()
    const b = element()
    const c = element()
    const d = element()
    const reject = [{ check: () => Promise.reject() }, () => true]
    delayed = true
    try {
        const full = coreCheck([a, b, d], true, 'sign', [reject])
        const other = coreCheck([c], true, 'sign', [reject])
        const incremental = coreCheck([b], true, 'sign', [])
        showEle(d, 'sign')
        flush()
        assert.deepEqual([...(await full)], [0])
        assert.deepEqual([...(await other)], [0])
        assert.equal((await incremental).size, 0)
        assert.deepEqual([a, b, c, d].map(hidden), [true, false, true, false])
    } finally {
        delayed = false
    }
})

test('异步检查未完成时复用卡片，过期结果不能写入 DOM 或返回旧命中索引', async () => {
    const card = element()
    let reject
    const slow = { check: () => new Promise((_, fail) => { reject = fail }) }
    const old = coreCheck([card], true, 'sign', [[slow, () => true]], [], [], true)
    await coreCheck([card], true, 'sign', [], [], [], true)
    reject()
    assert.equal((await old).size, 0)
    assert.equal(hidden(card), false)
})

test('专栏搜索逐列表识别作者，跳过非空间链接，右键批量操作不包含相邻作品，外部改动和复用均重判', async () => {
    const target = element()
    const make = (uids) => {
        const card = element()
        const author = card.nodes['.atc-author'] = element()
        const links = uids.map((uid) => element({ href: uid ? '//space.bilibili.com/' + uid : '/read/cv2' }, '作者' + uid))
        author.querySelectorAll = (s) => s === 'a[href]' ? links : []
        author.parents['div.media-list > *'] = card
        for (const link of links) {
            link.parents['.atc-author'] = author
            link.parents['a[href]'] = link
        }
        return { card, links }
    }
    const first = make(['111'])
    const second = make([null, '222', '333'])
    const third = make([null])
    const lists = [{ children: [first.card] }, { children: [second.card, third.card] }]
    target.querySelectorAll = (s) => s === 'div.media-list' ? lists : []
    const { handler, editor } = await page('article/pages/searchArticle', 'articleFilter', target)
    assert.deepEqual(handler(second.links[0]), [])
    const unknown = element({}, '未识别的合作者')
    unknown.parents['.atc-author'] = first.card.nodes['.atc-author']
    assert.deepEqual(handler(unknown), [])
    const [single, group] = handler(second.links[2])
    assert.match(single.name, /作者333.*UID 333/)
    group.fn()
    await tick()
    assert.deepEqual(storage.get(editor.id), ['222', '333'])
    assert.deepEqual([first.card, second.card, third.card].map(hidden), [false, true, false])
    GM_setValue(editor.id, ['111'], true)
    await tick()
    assert.deepEqual([first.card, second.card, third.card].map(hidden), [true, false, false])
    first.links[0].attributes.href = '//space.bilibili.com/222'
    observers.get(target).callback()
    await tick()
    assert.equal(hidden(first.card), false)
})

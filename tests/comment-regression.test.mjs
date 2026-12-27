import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { element, GM_setValue, hidden, page, shadowStore, storage, tick } from './mock-page.mjs'

const shadow = (await import('@/utils/shadow')).default
const observers = new Map()
shadow.addShadowObserver = (tag, observer) => observers.set(tag, observer)
const thread = 'BILI-COMMENT-THREAD-RENDERER'
const reply = 'BILI-COMMENT-REPLY-RENDERER'
const upStatus = 'video-comment-uploader-whitelist-status'
const uidKey = 'global-comment-uid-filter-value'
const blocked = '456'

beforeEach(() => {
    storage.clear()
    shadowStore.clear()
    observers.clear()
    storage.set(uidKey, [blocked])
})

function comment(tag, data) {
    const host = Object.assign(element(), { tagName: tag, __data: data })
    if (!shadowStore.has(tag)) shadowStore.set(tag, new Set())
    shadowStore.get(tag).add({ host })
    return host
}

function nameOf(host) {
    const target = element({}, '模拟昵称')
    target.parentElement = { id: 'user-name', getRootNode: () => ({ host }) }
    return target
}

async function render(host, tag = 'BILI-COMMENT-USER-INFO') {
    const target = nameOf(host)
    observers.get(tag).callback([{ target }, { target }])
    await tick()
}

async function setup() {
    const { items, handler } = await page('comment/pages/common', 'commentFilterCommon')
    const toggle = (key, enabled) => items.find((item) => item.id === key)[enabled ? 'enableFn' : 'disableFn']()
    return { toggle, handler }
}

test('主楼首轮缺 UID，之后容器变化时补查；复用同一宿主时立即解除旧作者的屏蔽', async () => {
    const late = comment(thread, { member: { uname: '模拟昵称' } })
    const stable = comment(thread, { mid: 117 })
    const { handler } = await setup()
    assert.equal(hidden(late), false)
    assert.deepEqual(handler(nameOf(late)), [])
    let writes = 0
    stable.style.removeProperty = () => writes++
    late.__data.member.mid = blocked
    observers.get('BILI-COMMENTS').callback()
    await tick()
    assert.equal(hidden(late), true)
    assert.match(handler(nameOf(late))[0].name, /^解除屏蔽/)
    late.__data = { member: { mid: '117', uname: '模拟昵称' } }
    await render(late)
    assert.equal(hidden(late), false)
    assert.match(handler(nameOf(late))[0].name, /UID 117/)
    assert.equal(writes, 0)
})

test('回复 UID 晚到和冲突均按最近宿主处理，黑名单与右键使用相同来源', async () => {
    const root = comment(thread, { mid: 999 })
    const sub = comment(reply, { member: {}, parent_reply_member: { mid: blocked } })
    sub.parentElement = root
    const { handler } = await setup()
    assert.deepEqual(handler(nameOf(sub)), [])
    sub.__data.member.mid = blocked
    await render(sub, reply)
    assert.equal(hidden(sub), true)
    assert.equal(hidden(root), false)
    sub.__data.mid = 777
    await render(sub)
    assert.equal(hidden(sub), false)
    assert.deepEqual(handler(nameOf(sub)), [])
    sub.__data.member.mid = '777'
    await render(sub)
    assert.match(handler(nameOf(sub))[0].name, /UID 777/)
})

test('UP 主豁免对主楼和回复统一归一化数字、字符串和 member.mid，缺失 UID 不产生豁免', async () => {
    const root = comment(thread, { mid: blocked })
    const sub = comment(reply, { member: { mid: blocked } })
    const other = comment(reply, { mid: 456 })
    root.__upMid = sub.__upMid = 456
    other.__upMid = '00456'
    const { toggle } = await setup()
    assert.ok([root, sub, other].every(hidden))
    toggle(upStatus, true)
    await tick()
    assert.ok(![root, sub, other].some(hidden))
    root.__upMid = undefined
    await render(root, thread)
    assert.equal(hidden(root), true)
    toggle(upStatus, false)
    await tick()
})

test('作者未确定时仍按内容过滤，不因两个未知 UID 相等而放行', async () => {
    const host = comment(thread, { content: { message: '模拟关键词' } })
    storage.set('global-comment-content-filter-value', ['关键词'])
    const { toggle } = await setup()
    toggle(upStatus, true)
    toggle('video-comment-content-filter-status', true)
    await tick()
    assert.equal(hidden(host), true)
    toggle('video-comment-content-filter-status', false)
    toggle(upStatus, false)
    await tick()
})

test('链式过滤随被回复者的 UID 到达和复用重新计算', async () => {
    const parent = comment(reply, { rpid_str: '101', member: {} })
    const child = comment(reply, { rpid_str: '102', parent_str: '101', mid: 777 })
    const { toggle } = await setup()
    toggle('video-comment-chain-filter-status', true)
    await tick()
    parent.__data.member.mid = blocked
    await render(parent)
    assert.deepEqual([hidden(parent), hidden(child)], [true, true])
    parent.__data.member.mid = '123'
    await render(parent)
    assert.deepEqual([hidden(parent), hidden(child)], [false, false])
    toggle('video-comment-chain-filter-status', false)
    await tick()
})

test('跨标签更新评论黑名单时立即重查主楼和回复，长 UID 不取舍入值', async () => {
    const long = '90071992547409931'
    const root = comment(thread, { member: { mid: long }, mid: Number(long) })
    const sub = comment(reply, { mid: long })
    const unsafe = comment(reply, { mid: Number(long) })
    const { handler } = await setup()
    assert.equal(hidden(root), false)
    GM_setValue(uidKey, [long], true)
    await tick()
    assert.deepEqual([root, sub, unsafe].map(hidden), [true, true, false])
    assert.deepEqual(handler(nameOf(unsafe)), [])
    GM_setValue(uidKey, [], true)
    await tick()
    assert.deepEqual([root, sub].map(hidden), [false, false])
})
